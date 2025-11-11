// src/tests/JugarSet.test.jsx
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { vi } from "vitest";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import Mesa from "../pages/Mesa.jsx";

// 🧩 Mock del hook personalizado
vi.mock("../hooks/useMesaGame.js", () => ({
  useMesaGame: vi.fn(),
}));
import { useMesaGame } from "../hooks/useMesaGame.js";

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
    // si Mesa usa más campos, agrégalos aquí
    ...overrides,
  });

  const makeActions = (overrides = {}) => ({
    onReponer: vi.fn(),
    onDescartar: vi.fn(),
    onEndTurn: vi.fn(),
    onJugarSet: mockOnJugarSet,
    ...overrides,
  });

  // Helper: renderizar Mesa dentro de un Router que provea useParams/useNavigate
  function renderMesa({ stateOverrides = {}, actionOverrides = {} } = {}) {
    useMesaGame.mockReturnValue({
      state: makeState(stateOverrides),
      actions: makeActions(actionOverrides),
      helpers: { HAND_TARGET: 3 },
    });

    // Importante: la ruta debe matchear el uso de useParams en Mesa
    return render(
      <MemoryRouter initialEntries={["/mesa/1/2"]}>
        <Routes>
          <Route path="/mesa/:game_id/:player_id" element={<Mesa />} />
        </Routes>
      </MemoryRouter>
    );
  }

  beforeEach(() => {
    vi.clearAllMocks();

    global.fetch = vi.fn(() =>
      Promise.resolve({
        json: () => Promise.resolve({ last_discarded_cards_id: ["mock-card"] }),
      })
    );
  });

  // ✅ Test 1: llamado correcto a onJugarSet
  test("llama a onJugarSet con los serverIds de las cartas seleccionadas", async () => {
    renderMesa({ stateOverrides: { selected: ["c1", "c2", "c3"] } });

    fireEvent.click(screen.getByRole("button", { name: /jugar set/i }));

    await waitFor(() => {
      expect(mockOnJugarSet).toHaveBeenCalledWith(["101", "102", "103"]);
    });
  });

  // ✅ Test 2: no llama a onJugarSet si no hay cartas seleccionadas
  test("no llama a onJugarSet si no hay cartas seleccionadas", async () => {
    renderMesa({ stateOverrides: { selected: [] } });

    fireEvent.click(screen.getByRole("button", { name: /jugar set/i }));

    await waitFor(() => {
      expect(mockOnJugarSet).not.toHaveBeenCalled();
    });
  });

  // ✅ Test 3: el botón 'Jugar Set' se desactiva si la partida terminó
  test("el botón 'Jugar Set' está deshabilitado cuando la partida terminó", () => {
    renderMesa({ stateOverrides: { finished: true } });

    const jugarButton = screen.getByRole("button", { name: /jugar set/i });
    expect(jugarButton).toBeDisabled();
  });
});
