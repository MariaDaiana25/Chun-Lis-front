import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Lobby from "../pages/Lobby.jsx";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: vi.fn(),
    useParams: () => ({ gameId: "999" }),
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

// Mock parcial del apiService.gameService
vi.mock("../services/apiService.js", () => ({
  gameService: {
    cancelGame: vi.fn(),
    quitGame: vi.fn(),
    start: vi.fn(),
  },
}));

import { useNavigate } from "react-router-dom";
import { gameService } from "../services/apiService.js";
import WSService from "../services/WSService.js";

describe("Lobby - Cancelar partida (owner)", () => {
  let navigateMock;

  beforeEach(() => {
    navigateMock = vi.fn();
    useNavigate.mockReturnValue(navigateMock);
    localStorage.clear();
    localStorage.setItem("maxPlayer", "4");
    localStorage.setItem("player_name", "OwnerUser");
    localStorage.setItem("player_id", "42");
    // marcar como host
    localStorage.setItem("is_host", "true");
    vi.clearAllMocks();
  });

  it("el host puede cancelar la partida y se llama gameService.cancelGame", async () => {
    gameService.cancelGame = vi.fn(() => Promise.resolve({ ok: true }));

    render(<Lobby />);

    // Asegurarnos de que WSService.connect fue llamado
    expect(WSService.connect).toHaveBeenCalledWith("999");

    const cancelBtn = screen.getByRole("button", { name: /cancelar partida/i });
    await userEvent.click(cancelBtn);

    expect(gameService.cancelGame).toHaveBeenCalledWith({
      gameId: "999",
      playerId: 42,
    });

    // No debería navegar todavía: la navegación se realiza cuando el WS notifica 'game_cancelled'
    expect(navigateMock).not.toHaveBeenCalledWith('/listarpartida');
  });

  it("maneja errores del backend al cancelar la partida sin lanzar", async () => {
    // Simular fallo del servidor
    const err = new Error("Backend failure");
    gameService.cancelGame = vi.fn(() => Promise.reject(err));

    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    render(<Lobby />);

    const cancelBtn = screen.getByRole("button", { name: /cancelar partida/i });
    await userEvent.click(cancelBtn);

    // Esperamos a que la promesa rechazada haya sido ejecutada
    await waitFor(() => {
      expect(gameService.cancelGame).toHaveBeenCalled();
    });

    // El componente captura el error y lo loguea; comprobamos que no se lanza excepción
    expect(consoleErrorSpy).toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });
});
