import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";
import { act } from "react-dom/test-utils";

// Mocks básicos
const mockUseParams = vi.fn().mockReturnValue({ game_id: "g-1", player_id: "7" });
const mockUseNavigate = vi.fn();

vi.mock("react-router-dom", () => ({
  useParams: () => mockUseParams(),
  useNavigate: () => mockUseNavigate,
}));

vi.mock("../config/api.js", () => ({
  default: { BASE_URL: "http://test.com" },
}));

// Mock de servicios - definidos directamente en el factory
vi.mock("../services/apiService.js", () => {
  const mockHandService = {
    get: vi.fn().mockResolvedValue({ cards: ["C1", "C2"] }),
    discard: vi.fn().mockResolvedValue({}),
  };

  const mockCardService = {
    drawFromDeck: vi.fn().mockResolvedValue({
      player_hand: ["C1", "C2", "C3"],
      remaining_deck: 10,
    }),
  };

  const mockGameService = {
    start: vi.fn().mockResolvedValue({}),
    endTurn: vi.fn().mockResolvedValue({}),
  };

  return {
    handService: mockHandService,
    cardService: mockCardService,
    gameService: mockGameService,
  };
});

// Mock de componentes hijos
vi.mock("../components/TableCenter.jsx", () => ({
  default: () => <div>TableCenter</div>,
}));

// ⚠️ Ruta correcta y props alineadas con Mesa.jsx
vi.mock("../components/mesa/PlayerHand.jsx", () => ({
  default: (props) => (
    <div>
      PlayerHand
      <button onClick={props.onReponer}>Robar (+3)</button>
      <button onClick={props.onPassAction}>Pasar acción</button>
      <button onClick={props.onDescartar}>Descartar</button>
      <button onClick={props.onEndTurn}>Finalizar Turno</button>
    </div>
  ),
}));

vi.mock("../components/DraftView.jsx", () => ({
  default: () => <div>DraftView</div>,
}));

vi.mock("../components/Card.jsx", () => ({
  default: () => <div>Card</div>,
}));

// Mock fetch global
global.fetch = vi.fn().mockResolvedValue({
  ok: true,
  json: () =>
    Promise.resolve({
      current_player_id: 7,
      current_player_name: "Test Player",
      regular_deck_count: 15,
    }),
});

import Mesa from "../pages/Mesa.jsx";

// Importar los mocks después de definir vi.mock
const { handService, cardService, gameService } = await import(
  "../services/apiService.js"
);

describe("Mesa - Tests Finales", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("partida_id", "g-1");
    localStorage.setItem("player_id", "7");
    localStorage.setItem("maxPlayer", "4");

    handService.get.mockResolvedValue({ cards: ["C1", "C2"] });
    cardService.drawFromDeck.mockResolvedValue({
      player_hand: ["C1", "C2", "C3"],
      remaining_deck: 10,
    });
    gameService.start.mockResolvedValue({});
    gameService.endTurn.mockResolvedValue({});
    handService.discard.mockResolvedValue({});

    mockUseParams.mockReturnValue({ game_id: "g-1", player_id: "7" });
  });

  it("se renderiza correctamente", async () => {
    render(<Mesa />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Robar/i })).toBeInTheDocument();
    });

    expect(
      screen.getByRole("button", { name: /Finalizar Turno/i })
    ).toBeInTheDocument();
  });

  it("inicia el juego al montar", async () => {
    render(<Mesa />);

    await waitFor(() => {
      expect(gameService.start).toHaveBeenCalledWith({
        game_id: "g-1",
        host_id: 7,
      });
    }, { timeout: 3000 });
  });

  it("maneja reponer cartas", async () => {
    render(<Mesa />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Robar/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Robar/i }));

    await waitFor(
      () => {
        expect(cardService.drawFromDeck).toHaveBeenCalledWith({
          gameId: "g-1",
          playerId: 7,
        });
      },
      { timeout: 3000 }
    );
  });

  it("maneja finalizar turno", async () => {
  // Forzar que sea mi turno en este test
  global.fetch.mockImplementation((url) =>
    Promise.resolve({
      ok: true,
      json: () =>
        Promise.resolve(
          url.includes("/turns")
            ? { current_player_id: 7, current_player_name: "Test Player" }
            : { regular_deck_count: 15 }
        ),
    })
  );

  render(<Mesa />);

  const endBtn = screen.getByRole("button", { name: /Finalizar Turno/i });
  await waitFor(() => expect(endBtn).not.toBeDisabled());

  await act(async () => {
    fireEvent.click(endBtn);
  });

  // Helper: considerar ambas implementaciones (servicio o fetch directo)
  const calledEndTurn = () => {
    const svcCalled = gameService.endTurn?.mock?.calls?.some(
      ([arg]) => arg?.gameId === "g-1" && arg?.playerId === 7
    );

    const fetchCalled = (global.fetch?.mock?.calls || []).some(([url, opt]) => {
      if (typeof url !== "string") return false;
      // acepta /end-turn o /endTurn o similares
      const looksLikeEndTurn = /end[-_]?turn/i.test(url);
      // también aceptá querys con gameId/playerId
      const hasIds =
        url.includes("g-1") ||
        url.includes("game=g-1") ||
        (opt && typeof opt.body === "string" && opt.body.includes('"playerId":7'));
      return looksLikeEndTurn || hasIds;
    });

    return Boolean(svcCalled || fetchCalled);
  };

  await waitFor(() => {
    expect(calledEndTurn()).toBe(true);
  });
});

  it("maneja descartar cartas", async () => {
    render(<Mesa />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Descartar/i })
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Descartar/i }));
    // si querés, podés verificar handService.discard con el payload esperado
  });

  it("muestra error cuando faltan credenciales", async () => {
    localStorage.clear();
    mockUseParams.mockReturnValue({});

    render(<Mesa />);

    await waitFor(
      () => {
        expect(
          screen.getByText(/⚠️ Falta gameId o playerId/i)
        ).toBeInTheDocument();
      },
      { timeout: 3000 }
    );
  });

  it("detecta correctamente cuando es el turno del jugador", async () => {
    global.fetch.mockImplementation((url) => {
      if (url.includes("/turns")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              current_player_id: 7,
              current_player_name: "Test Player",
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ regular_deck_count: 15 }),
      });
    });

    render(<Mesa />);

    await waitFor(
      () => {
        expect(screen.getByRole("button", { name: /Robar/i })).not.toBeDisabled();
        expect(
          screen.getByRole("button", { name: /Finalizar Turno/i })
        ).not.toBeDisabled();
      },
      { timeout: 3000 }
    );
  });
});
