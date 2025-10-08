import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import React from "react";

// --- Mocks previos --- //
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

// Mock API config
vi.mock("../config/api.js", () => ({
  default: { BASE_URL: "http://127.0.0.1:8000" },
}));

// Captura de props que recibe TableCenter y PlayerHand
const tableCenterSpy = vi.fn();
const playerHandSpy = vi.fn();

// Mock de componentes hijos para inspeccionar props sin render complejo
vi.mock("../components/TableCenter.jsx", () => ({
  default: (props) => {
    tableCenterSpy(props);
    return <div>TableCenter</div>;
  },
}));

vi.mock("../components/PlayerHand.jsx", () => ({
  default: (props) => {
    playerHandSpy(props);
    return (
      <div>
        PlayerHand
        <button onClick={props.onDescartar}>descartar</button>
        <button onClick={props.onReponer}>reponer</button>
      </div>
    );
  },
}));

vi.mock("../components/Card.jsx", () => ({
  default: () => <div>Card</div>,
}));

// Mock de servicios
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

// Mock WebSocket
class WSStub {
  constructor(url) {
    WSStub.instances.push(this);
    this.url = url;
    this.onmessage = null;
    this.onclose = null;
  }
  close() {
    this.onclose && this.onclose();
  }
}
WSStub.instances = [];

const RealWS = global.WebSocket;

import Mesa from "../pages/Mesa.jsx";

describe("Mesa (integración mínima)", () => {
  beforeEach(() => {
    // Estado limpio
    WSStub.instances = [];
    localStorage.clear();
    vi.restoreAllMocks();

    // Stub global WebSocket
    global.WebSocket = WSStub;

    // Respuestas por defecto:
    // - primer GET devuelve 4 cartas (force reponer)
    getMock.mockResolvedValueOnce({ cards: ["A", "B", "C", "D"] });

    // drawFromDeck llamadas hasta llegar a 6
    drawFromDeckMock
      .mockResolvedValueOnce({
        added_card: "E",
        remaining_deck: 10,
        player_hand: ["A", "B", "C", "D", "E"],
      })
      .mockResolvedValueOnce({
        added_card: "F",
        remaining_deck: 9,
        player_hand: ["A", "B", "C", "D", "E", "F"],
      });

    // start OK
    startMock.mockResolvedValue({});
  });

  afterEach(() => {
    global.WebSocket = RealWS;
  });

  it("monta, asegura start, carga mano y repone hasta 6", async () => {
    await act(async () => {
      render(<Mesa opponents={3} />);
    });

    // gameService.start fue llamado
    expect(startMock).toHaveBeenCalled();

    // handService.get fue llamado una vez al inicio
    expect(getMock).toHaveBeenCalled();

    // drawFromDeck se llamó para llegar a 6
    expect(drawFromDeckMock).toHaveBeenCalledTimes(2);

    // TableCenter recibió remainingDeck actualizado (9)
    // (última respuesta del drawFromDeckMock)
    const lastProps = tableCenterSpy.mock.calls.at(-1)[0];
    expect(lastProps.remainingDeck).toBe(9);

    // Se creó WebSocket con la ruta correcta
    expect(WSStub.instances.length).toBe(1);
    expect(WSStub.instances[0].url).toMatch(/^ws:\/\/127\.0\.0\.1:8000\/ws\/g-1$/);
  });

  it("actualiza contador al recibir evento draw_from_deck por WS", async () => {
    await act(async () => {
      render(<Mesa opponents={1} />);
    });

    const ws = WSStub.instances[0];

    // Disparamos un mensaje WS con remaining_in_deck=5
    await act(async () => {
      ws.onmessage &&
        ws.onmessage({
          data: JSON.stringify({
            event: "draw_from_deck",
            player_id: Number(paramsMock.player_id),
            remaining_in_deck: 5,
          }),
        });
    });

    const lastProps = tableCenterSpy.mock.calls.at(-1)[0];
    expect(lastProps.remainingDeck).toBe(5);
    // además guardó en localStorage
    expect(localStorage.getItem("deck_remaining_g-1")).toBe("5");
  });
});
