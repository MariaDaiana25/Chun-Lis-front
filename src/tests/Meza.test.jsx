// src/tests/Meza.test.jsx
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent, waitFor } from "@testing-library/react";
import React from "react";

// ---------- Router mocks ----------
const navigateMock = vi.fn();
const paramsMock = { game_id: "g-1", player_id: "7" };

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => navigateMock,
    useParams: () => paramsMock,
  };
});

// ---------- API config ----------
vi.mock("../config/api.js", () => ({
  default: { BASE_URL: "http://127.0.0.1:8000" },
}));

// ---------- Spies para componentes hijos ----------
const tableCenterSpy = vi.fn();
const playerHandSpy = vi.fn();

vi.mock("../components/TableCenter.jsx", () => ({
  default: (props) => {
    tableCenterSpy(props);
    return <div>TableCenter</div>;
  },
}));

// Mock de PlayerHand con botones visibles "descartar" y "reponer"
vi.mock("../components/PlayerHand.jsx", () => ({
  default: (props) => {
    playerHandSpy(props);
    return (
      <div>
        PlayerHand
        <button onClick={() => props.onDescartar?.()}>descartar</button>
        <button onClick={() => props.onReponer?.()}>reponer</button>
      </div>
    );
  },
}));

vi.mock("../components/Card.jsx", () => ({
  default: () => <div>Card</div>,
}));

// ---------- Servicios ----------
const getMock = vi.fn();
const discardMock = vi.fn();
const drawFromDeckMock = vi.fn();
const startMock = vi.fn();

vi.mock("../services/apiService.js", () => ({
  handService: {
    get: (...args) => getMock(...args),
    discard: (...args) => discardMock(...args),
  },
  cardService: {
    drawFromDeck: (...args) => drawFromDeckMock(...args),
  },
  gameService: {
    start: (...args) => startMock(...args),
  },
}));

// ---------- fetch para /turns y /decks ----------
const realFetch = global.fetch;
function makeJsonResponse(data, ok = true, status = 200) {
  return {
    ok,
    status,
    statusText: ok ? "OK" : "ERR",
    text: async () => JSON.stringify(data),
  };
}

import Mesa from "../pages/Mesa.jsx";

describe("Mesa (integración mínima, versión modularizada sin WS)", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();

    // Respuesta inicial: 4 cartas (no completa mano)
    getMock.mockResolvedValue({ cards: ["A", "B", "C", "D"] });

    // start OK
    startMock.mockResolvedValue({});

    // controlamos el valor que devolverá /decks
    let lastDeckCount = 12;

    // drawFromDeck: dos llamadas para llegar a 6, y sincronizamos lastDeckCount
    drawFromDeckMock
      .mockImplementationOnce(async () => {
        const res = {
          added_card: "E",
          remaining_deck: 10,
          player_hand: ["A", "B", "C", "D", "E"],
        };
        lastDeckCount = res.remaining_deck;
        return res;
      })
      .mockImplementationOnce(async () => {
        const res = {
          added_card: "F",
          remaining_deck: 9,
          player_hand: ["A", "B", "C", "D", "E", "F"],
        };
        lastDeckCount = res.remaining_deck;
        return res;
      });

    // Mock de fetch para endpoints del hook (turnos/decks/finish)
    global.fetch = vi.fn(async (url) => {
      const u = String(url);
      if (u.endsWith("/turns")) {
        return makeJsonResponse({
          current_player_id: Number(paramsMock.player_id),
          current_player_name: "Player 7",
        });
      }
      if (u.endsWith("/decks")) {
        return makeJsonResponse({ regular_deck_count: lastDeckCount });
      }
      if (u.endsWith("/finish-game")) {
        return makeJsonResponse({ winner: null });
      }
      return makeJsonResponse({});
    });
  });

  afterEach(() => {
    global.fetch = realFetch;
  });

  it("monta, asegura start, carga mano; al reponer actualiza remainingDeck y localStorage", async () => {
    await act(async () => {
      render(<Mesa opponents={3} />);
    });

    // init
    expect(startMock).toHaveBeenCalled();
    expect(getMock).toHaveBeenCalled();

    // Click 1 en "reponer"
    await act(async () => {
      fireEvent.click(screen.getByText("reponer"));
    });

    // Click 2 en "reponer"
    await act(async () => {
      fireEvent.click(screen.getByText("reponer"));
    });

    // Esperamos a que TableCenter reciba el último valor (9)
    await waitFor(() => {
      const lastProps = tableCenterSpy.mock.calls.at(-1)[0];
      expect(lastProps.remainingDeck === 9 || lastProps.remainingDeck === "9").toBe(true);
    });

    // Persistido en localStorage
    expect(localStorage.getItem("deck_remaining_g-1")).toBe("9");
  });

  it("no rompe si descartar se llama sin selección (no crashea)", async () => {
    await act(async () => {
      render(<Mesa opponents={1} />);
    });

    await act(async () => {
      fireEvent.click(screen.getByText("descartar"));
    });

    expect(screen.getByText("PlayerHand")).toBeInTheDocument();
    expect(playerHandSpy).toHaveBeenCalled();
  });
});
