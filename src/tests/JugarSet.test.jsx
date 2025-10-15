import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { vi } from "vitest";
import { BrowserRouter } from "react-router-dom"; // ✅ Importa BrowserRouter
import Mesa from "../pages/Mesa.jsx";
import { useMesaGame } from "../hooks/useMesaGame.js";

// 🧩 Mock del hook personalizado
vi.mock("../hooks/useMesaGame.js", () => ({
  useMesaGame: vi.fn(),
}));

describe("Mesa - botón 'Jugar Set'", () => {
  const mockOnJugarSet = vi.fn();

  const makeState = (overrides = {}) => ({
    myHand: [
      { id: "c1", fromServer: true, serverId: "101" },
      { id: "c2", fromServer: true, serverId: "102" },
      { id: "c3", fromServer: true, serverId: "103" },
    ],
    selected: [],
    setSelected: vi.fn(),
    remainingDeck: 10,
    finished: false,
    winner: null,
    currentPlayerName: "Jugador 1",
    isMyTurn: true,
    loading: false,
    error: null,
    mesaSets: [],
    draftCards: [],
    draftLoading: false,
    draftError: null,
    showTurnEnded: false,
    ...overrides,
  });

  const makeActions = (overrides = {}) => ({
    onReponer: vi.fn(),
    onDescartar: vi.fn(),
    onEndTurn: vi.fn(),
    onJugarSet: mockOnJugarSet,
    ...overrides,
  });

  // ✅ Función helper para renderizar con Router
  const renderWithRouter = (ui, { route = '/' } = {}) => {
    window.history.pushState({}, 'Test page', route);
    return render(ui, { wrapper: BrowserRouter });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ✅ Test 1: llamado correcto a onJugarSet
  test("llama a onJugarSet con los serverIds de las cartas seleccionadas", async () => {
    useMesaGame.mockReturnValue({
      state: makeState({ selected: ["c1", "c2", "c3"] }),
      actions: makeActions(),
      helpers: { HAND_TARGET: 3 },
    });

    renderWithRouter(<Mesa gameId="1" playerId="2" />);

    fireEvent.click(screen.getByRole("button", { name: /jugar set/i }));

    await waitFor(() => {
      expect(mockOnJugarSet).toHaveBeenCalledWith(["101", "102", "103"]);
    });
  });

  // ✅ Test 2: no llama a onJugarSet si no hay cartas seleccionadas
  test("no llama a onJugarSet si no hay cartas seleccionadas", async () => {
    useMesaGame.mockReturnValue({
      state: makeState({ selected: [] }),
      actions: makeActions(),
      helpers: { HAND_TARGET: 3 },
    });

    renderWithRouter(<Mesa gameId="1" playerId="2" />);

    fireEvent.click(screen.getByRole("button", { name: /jugar set/i }));

    await waitFor(() => {
        expect(mockOnJugarSet).not.toHaveBeenCalled();
    });
  });

  // ✅ Test 3: el botón 'Jugar Set' se desactiva si la partida terminó
  test("el botón 'Jugar Set' está deshabilitado cuando la partida terminó", () => {
    useMesaGame.mockReturnValue({
      state: makeState({ finished: true }),
      actions: makeActions(),
      helpers: { HAND_TARGET: 3 },
    });

    renderWithRouter(<Mesa gameId="1" playerId="2" />);

    const jugarButton = screen.getByRole("button", { name: /jugar set/i });
    expect(jugarButton).toBeDisabled();
  });
});
