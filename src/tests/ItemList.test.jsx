import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ItemList from "../components/ItemList.jsx";
import { createHttpService } from "../services/HttpService";
import { createWSService } from "../services/WSService";

// Mock de react-router-dom
vi.mock("react-router-dom", () => ({
  useNavigate: vi.fn(),
}));

// Mock de HttpService
vi.mock("../services/HttpService", () => ({
  createHttpService: vi.fn(),
}));

// Mock de WSService
vi.mock("../services/WSService", () => ({
  createWSService: vi.fn(),
}));

describe("ItemList", () => {
  let mockHttpService;
  let mockWSService;
  let mockNavigate;

  beforeEach(async () => {
    // Setup localStorage mock
    const store = { player_id: "1" };
    global.localStorage = {
      getItem: vi.fn((key) => store[key] || null),
      setItem: vi.fn((key, value) => {
        store[key] = value;
      }),
      clear: vi.fn(() => {
        Object.keys(store).forEach((key) => delete store[key]);
      }),
    };

    // Mock navigate
    mockNavigate = vi.fn();
    const { useNavigate } = await import("react-router-dom");
    useNavigate.mockReturnValue(mockNavigate);

    // Mock HTTP service
    mockHttpService = {
      getGames: vi.fn(),
      joinGame: vi.fn(),
    };
    createHttpService.mockReturnValue(mockHttpService);

    // Mock WebSocket service
    mockWSService = {
      connect: vi.fn(),
      disconnect: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
    };
    createWSService.mockReturnValue(mockWSService);
  });

  it("renderiza mensaje cuando no hay partidas", async () => {
    mockHttpService.getGames.mockResolvedValue([]);

    render(<ItemList />);

    await waitFor(() => {
      expect(screen.getByText(/No hay partidas disponibles/i)).toBeInTheDocument();
    });
  });

  it("muestra lista de partidas correctamente", async () => {
    const mockGames = [
      {
        id: "game-123",
        started: false,
        max_players: 4,
        players: ["Alice", "Bob"],
        password: null,
      },
      {
        id: "game-456",
        started: false,
        max_players: 6,
        players: ["Charlie"],
        password: "secret",
      },
    ];

    mockHttpService.getGames.mockResolvedValue(mockGames);

    render(<ItemList />);

    await waitFor(() => {
      expect(screen.getByText(/Partida game-123/i)).toBeInTheDocument();
      expect(screen.getByText(/Partida game-456/i)).toBeInTheDocument();
      expect(screen.getByText(/2\/4 jugadores/i)).toBeInTheDocument();
      expect(screen.getByText(/1\/6 jugadores/i)).toBeInTheDocument();
    });
  });

  it("muestra icono de candado en partidas con contraseña", async () => {
    const mockGames = [
      {
        id: "game-secure",
        started: false,
        max_players: 4,
        players: ["Alice"],
        password: "secret123",
      },
    ];

    mockHttpService.getGames.mockResolvedValue(mockGames);

    render(<ItemList />);

    await waitFor(() => {
      expect(screen.getByText(/🔒/)).toBeInTheDocument();
    });
  });

  it("permite unirse a partida sin contraseña", async () => {
    const mockGames = [
      {
        id: "game-public",
        started: false,
        max_players: 4,
        players: ["Alice"],
        password: null,
      },
    ];

    mockHttpService.getGames.mockResolvedValue(mockGames);
    mockHttpService.joinGame.mockResolvedValue({ success: true });

    render(<ItemList />);

    await waitFor(() => {
      expect(screen.getByText(/Unirse/i)).toBeInTheDocument();
    });

    const joinButton = screen.getByText(/Unirse/i);
    await userEvent.click(joinButton);

    await waitFor(() => {
      expect(mockHttpService.joinGame).toHaveBeenCalledWith("game-public", null);
      expect(mockNavigate).toHaveBeenCalledWith("/lobby/game-public");
    });
  });

  it("muestra modal de contraseña para partidas protegidas", async () => {
    const mockGames = [
      {
        id: "game-private",
        started: false,
        max_players: 4,
        players: ["Alice"],
        password: "secret123",
      },
    ];

    mockHttpService.getGames.mockResolvedValue(mockGames);

    render(<ItemList />);

    await waitFor(() => {
      expect(screen.getByText(/Unirse/i)).toBeInTheDocument();
    });

    const joinButton = screen.getByText(/Unirse/i);
    await userEvent.click(joinButton);

    await waitFor(() => {
      expect(screen.getByText(/Partida Privada/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Ingresa la contraseña/i)).toBeInTheDocument();
    });
  });

  it("permite ingresar contraseña y unirse a partida privada", async () => {
    const mockGames = [
      {
        id: "game-private",
        started: false,
        max_players: 4,
        players: ["Alice"],
        password: "secret123",
      },
    ];

    mockHttpService.getGames.mockResolvedValue(mockGames);
    mockHttpService.joinGame.mockResolvedValue({ success: true });

    render(<ItemList />);

    await waitFor(() => {
      expect(screen.getByText(/Unirse/i)).toBeInTheDocument();
    });

    // Abrir modal
    const joinButton = screen.getByText(/Unirse/i);
    await userEvent.click(joinButton);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ingresa la contraseña/i)).toBeInTheDocument();
    });

    // Ingresar contraseña
    const passwordInput = screen.getByPlaceholderText(/Ingresa la contraseña/i);
    await userEvent.type(passwordInput, "secret123");

    // Enviar (el segundo botón "Unirse" es el del modal)
    const submitButtons = screen.getAllByRole("button", { name: /Unirse/i });
    const submitButton = submitButtons[1]; // El segundo es el del modal
    await userEvent.click(submitButton);

    await waitFor(() => {
      expect(mockHttpService.joinGame).toHaveBeenCalledWith("game-private", "secret123");
      expect(mockNavigate).toHaveBeenCalledWith("/lobby/game-private");
    });
  });

  it("muestra error cuando la contraseña es incorrecta", async () => {
    const mockGames = [
      {
        id: "game-private",
        started: false,
        max_players: 4,
        players: ["Alice"],
        password: "secret123",
      },
    ];

    mockHttpService.getGames.mockResolvedValue(mockGames);
    mockHttpService.joinGame.mockRejectedValue(new Error("Contraseña incorrecta"));

    render(<ItemList />);

    await waitFor(() => {
      expect(screen.getByText(/Unirse/i)).toBeInTheDocument();
    });

    // Abrir modal
    const joinButton = screen.getByText(/Unirse/i);
    await userEvent.click(joinButton);

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ingresa la contraseña/i)).toBeInTheDocument();
    });

    // Ingresar contraseña incorrecta
    const passwordInput = screen.getByPlaceholderText(/Ingresa la contraseña/i);
    await userEvent.type(passwordInput, "wrongpassword");

    // Enviar (el segundo botón "Unirse" es el del modal)
    const submitButtons = screen.getAllByRole("button", { name: /Unirse/i });
    const submitButton = submitButtons[1]; // El segundo es el del modal
    await userEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/Contraseña incorrecta/i)).toBeInTheDocument();
    });
  });

  it("no muestra botón de unirse para partidas llenas", async () => {
    const mockGames = [
      {
        id: "game-full",
        started: false,
        max_players: 2,
        players: ["Alice", "Bob"],
        password: null,
      },
    ];

    mockHttpService.getGames.mockResolvedValue(mockGames);

    render(<ItemList />);

    await waitFor(() => {
      expect(screen.getByText(/Llena/i)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Unirse/i })).not.toBeInTheDocument();
    });
  });

  it("no muestra botón de unirse para partidas en curso", async () => {
    const mockGames = [
      {
        id: "game-started",
        started: true,
        max_players: 4,
        players: ["Alice", "Bob"],
        password: null,
      },
    ];

    mockHttpService.getGames.mockResolvedValue(mockGames);

    render(<ItemList />);

    await waitFor(() => {
      const enCursoElements = screen.getAllByText(/En curso/i);
      expect(enCursoElements.length).toBeGreaterThan(0);
      expect(screen.queryByRole("button", { name: /Unirse/i })).not.toBeInTheDocument();
    });
  });

  it("muestra error si no hay player_id al intentar unirse", async () => {
    global.localStorage.getItem = vi.fn(() => null);

    const mockGames = [
      {
        id: "game-123",
        started: false,
        max_players: 4,
        players: ["Alice"],
        password: null,
      },
    ];

    mockHttpService.getGames.mockResolvedValue(mockGames);

    // Mock alert
    global.alert = vi.fn();

    render(<ItemList />);

    await waitFor(() => {
      expect(screen.getByText(/Unirse/i)).toBeInTheDocument();
    });

    const joinButton = screen.getByText(/Unirse/i);
    await userEvent.click(joinButton);

    expect(global.alert).toHaveBeenCalledWith(
      expect.stringContaining("Debes registrarte primero")
    );
  });
});
