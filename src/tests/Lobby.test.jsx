import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Lobby from "../pages/Lobby.jsx";

// 🔹 Mock de react-router-dom
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return { 
    ...actual, 
    useNavigate: vi.fn(), 
    useParams: () => ({ gameId: "123" }) 
  };
});

import { useNavigate } from "react-router-dom";

// 🔹 Mock de WebSocket con vi.fn()
const MockWebSocket = vi.fn(() => {
  return {
    send: vi.fn(),
    close: vi.fn(),
    onopen: null,
    onmessage: null,
  };
});
vi.stubGlobal("WebSocket", MockWebSocket);

describe("Lobby", () => {
  let navigateMock;

  beforeEach(() => {
    navigateMock = vi.fn();
    useNavigate.mockReturnValue(navigateMock);
    localStorage.setItem("maxPlayer", "4");
    localStorage.setItem("player_name", "Alice");

    // Resetear mock de WebSocket antes de cada test
    MockWebSocket.mockClear();
  });

  it("renderiza correctamente el lobby inicial", () => {
    render(<Lobby />);
    expect(screen.getByText(/Lobby de la Partida/i)).toBeInTheDocument();
    expect(screen.getByText(/Jugadores Unidos 0 de 4/i)).toBeInTheDocument();
  });

  it("actualiza jugadores al recibir evento player_joined", async () => {
    render(<Lobby />);
    const instance = MockWebSocket.mock.results[0].value; // primera instancia creada

    const fakeData = {
      event: "player_joined",
      players: ["Alice", "Bob"],
      count: 2,
      host: "Alice",
    };
    instance.onmessage({ data: JSON.stringify(fakeData) });

    expect(await screen.findByText(/Jugadores Unidos 2 de 4/i)).toBeInTheDocument();
  });

  it("envía START_GAME y navega al presionar iniciar partida", async () => {
    render(<Lobby />);
    const instance = MockWebSocket.mock.results[0].value;

    await userEvent.click(screen.getByRole("button", { name: /Iniciar Partida/i }));

    expect(instance.send).toHaveBeenCalledWith(JSON.stringify({ type: "START_GAME" }));
    expect(navigateMock).toHaveBeenCalledWith("/mesa");
  });
});