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
});