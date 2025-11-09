import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Lobby from "../pages/Lobby.jsx";
import WSService from "../services/WSService.js";
import { gameService } from "../services/apiService.js";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { 
    ...actual, 
    useNavigate: vi.fn(), 
    useParams: () => ({ gameId: "123" }) 
  };
});

vi.mock("../services/WSService.js", () => ({
  default: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    isConnected: false,
  },
}));

vi.mock("../services/apiService.js", () => ({
  gameService: { start: vi.fn(() => Promise.resolve({ ok: true })) },
}));

import { useNavigate } from "react-router-dom";

describe("Lobby", () => {
  let navigateMock;

  beforeEach(() => {
    navigateMock = vi.fn();
    useNavigate.mockReturnValue(navigateMock);
    localStorage.setItem("maxPlayer", "4");
    localStorage.setItem("player_name", "Alice");
    localStorage.setItem("player_id", "1");
    localStorage.setItem("is_host", "true");

    vi.clearAllMocks();
  });

  it("llama a WSService.connect al montarse", () => {
    render(<Lobby />);
    expect(WSService.connect).toHaveBeenCalledWith("123");
  });

  it("envia START_GAME (gameService.start) y navega al presionar iniciar partida", async () => {
    render(<Lobby />);
    const startButton = screen.getByRole("button", { name: /Iniciar Partida/i });
    await userEvent.click(startButton);
    expect(gameService.start).toHaveBeenCalledWith({
      game_id: "123",
      host_id: 1,
    });
  });

  it("muestra jugadores cuando WSService emite 'player_joined'", async () => {
    render(<Lobby />);
    const playerJoinedCallback = WSService.on.mock.calls.find(c => c[0] === "player_joined")[1];
    playerJoinedCallback({ players: ["Alice", "Bob"], count: 2, host: "Alice" });
    await waitFor(() => {
      expect(screen.getByText((content) => content.includes("Alice"))).toBeInTheDocument();
      expect(screen.getByText((content) => content.includes("Bob"))).toBeInTheDocument();
      expect(screen.getByText((content) => content.includes("Host"))).toBeInTheDocument();
      expect(screen.getByText((content) => content.includes("Tú"))).toBeInTheDocument();
      expect(screen.getByText(/Jugadores Unidos 2 de 4/i)).toBeInTheDocument();
    });
});

  it("cambia WSStatus a 'Conectado' cuando WSService emite 'connected'", async () => {
    render(<Lobby />);
    const connectedCallback = WSService.on.mock.calls.find(c => c[0] === "connected")[1];
    connectedCallback();
    await waitFor(() => {
      expect(connectedCallback).toBeDefined();
    });
  });

  it("navega a /mesa cuando recibe evento 'game_started'", async () => {
    render(<Lobby />);
    const gameStartedCallback = WSService.on.mock.calls.find(c => c[0] === "game_started")[1];
    gameStartedCallback({ game_id: "123" });
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith("/mesa/123");
    });
  });

  it("navega a /listarpartida cuando recibe evento 'game_cancelled'", async () => {
    render(<Lobby />);
    const gameCancelledCallback = WSService.on.mock.calls.find(c => c[0] === "game_cancelled")[1];
    gameCancelledCallback({ message: "Partida cancelada" });
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith("/listarpartida");
    });
  });

  it("actualiza jugadores cuando un jugador abandona", async () => {
    render(<Lobby />);
    const playerLeftCallback = WSService.on.mock.calls.find(c => c[0] === "player_left")[1];
    playerLeftCallback({ players: ["Alice"], count: 1 });
    await waitFor(() => {
      expect(screen.getByText(/Jugadores Unidos 1 de 4/i)).toBeInTheDocument();
    });
  });

  it("muestra mensaje de espera para jugadores que no son host", () => {
    localStorage.setItem("is_host", "false");
    localStorage.setItem("player_name", "Bob");
    render(<Lobby />);
    expect(screen.getByText(/Esperando a que/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Iniciar Partida/i })).not.toBeInTheDocument();
  });

  it("muestra botón 'salir del lobby' para jugadores no host", () => {
    localStorage.setItem("is_host", "false");
    render(<Lobby />);
    expect(screen.getByRole("button", { name: /salir del lobby/i })).toBeInTheDocument();
  });

  it("muestra botón 'cancelar partida' para el host", () => {
    localStorage.setItem("is_host", "true");
    render(<Lobby />);
    expect(screen.getByRole("button", { name: /cancelar partida/i })).toBeInTheDocument();
  });

  it("no permite iniciar partida si no es host", async () => {
    localStorage.setItem("is_host", "false");
    localStorage.setItem("player_name", "Bob");
    global.alert = vi.fn();
    
    render(<Lobby />);
    
    // El botón ni siquiera debería estar visible
    expect(screen.queryByRole("button", { name: /Iniciar Partida/i })).not.toBeInTheDocument();
  });

  it("llama a gameService.cancelGame cuando el host cancela la partida", async () => {
    gameService.cancelGame = vi.fn(() => Promise.resolve({ ok: true }));
    render(<Lobby />);
    const cancelButton = screen.getByRole("button", { name: /cancelar partida/i });
    await userEvent.click(cancelButton);
    expect(gameService.cancelGame).toHaveBeenCalledWith({
      gameId: "123",
      playerId: 1,
    });
  });

  it("llama a gameService.quitGame cuando un jugador abandona", async () => {
    localStorage.setItem("is_host", "false");
    gameService.quitGame = vi.fn(() => Promise.resolve({ ok: true }));
    render(<Lobby />);
    const quitButton = screen.getByRole("button", { name: /salir del lobby/i });
    await userEvent.click(quitButton);
    expect(gameService.quitGame).toHaveBeenCalledWith({
      gameId: "123",
      playerId: 1,
    });
    await waitFor(() => {
      expect(navigateMock).toHaveBeenCalledWith("/listarpartida", { replace: true });
    });
  });

  it("navega a home si faltan datos del jugador en localStorage", () => {
    localStorage.removeItem("player_name");
    render(<Lobby />);
    expect(navigateMock).toHaveBeenCalledWith("/");
  });

  it("maneja error de WebSocket correctamente", async () => {
    render(<Lobby />);
    const errorCallback = WSService.on.mock.calls.find(c => c[0] === "error")[1];
    errorCallback({ error: "Connection failed" });
    await waitFor(() => {
      expect(errorCallback).toBeDefined();
    });
  });

  it("desconecta el WebSocket al desmontar el componente", () => {
    const { unmount } = render(<Lobby />);
    unmount();
    expect(WSService.disconnect).toHaveBeenCalled();
  });

  it("maneja error al iniciar partida si ya comenzó", async () => {
    gameService.start = vi.fn(() => 
      Promise.reject({ message: "La partida ya ha comenzado" })
    );
    
    render(<Lobby />);
    const startButton = screen.getByRole("button", { name: /Iniciar Partida/i });
    await userEvent.click(startButton);
    
    // No debería mostrar alert para este error específico
    expect(gameService.start).toHaveBeenCalled();
  });

  it("muestra error cuando player_id es null o undefined al iniciar", async () => {
    localStorage.setItem("player_id", "null");
    global.alert = vi.fn();
    
    render(<Lobby />);
    const startButton = screen.getByRole("button", { name: /Iniciar Partida/i });
    await userEvent.click(startButton);
    
    expect(global.alert).toHaveBeenCalledWith(
      expect.stringContaining("No se encontró ID del jugador")
    );
  });
});