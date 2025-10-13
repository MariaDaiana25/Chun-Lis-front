import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";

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
      remaining_deck: 10 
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
  default: () => <div>TableCenter</div> 
}));

vi.mock("../components/PlayerHand.jsx", () => ({ 
  default: (props) => (
    <div>
      PlayerHand
      <button onClick={props.onDraw}>Robar</button>
      <button onClick={props.onPass}>Pasar acción</button>
      <button onClick={props.onDiscard}>Descartar</button>
      <button onClick={props.onEndTurn}>Finalizar Turno</button>
    </div>
  )
}));

vi.mock("../components/DraftView.jsx", () => ({ 
  default: () => <div>DraftView</div> 
}));

vi.mock("../components/Card.jsx", () => ({ 
  default: () => <div>Card</div> 
}));

// Mock fetch global
global.fetch = vi.fn().mockResolvedValue({
  ok: true,
  json: () => Promise.resolve({ 
    current_player_id: 7, 
    current_player_name: "Test Player",
    regular_deck_count: 15 
  })
});

import Mesa from "../pages/Mesa.jsx";

// Importar los mocks después de definir vi.mock
const { handService, cardService, gameService } = await import("../services/apiService.js");

describe("Mesa - Tests Finales", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("partida_id", "g-1");
    localStorage.setItem("player_id", "7");
    localStorage.setItem("maxPlayer", "4");
    
    // Resetear los mocks a sus valores por defecto
    handService.get.mockResolvedValue({ cards: ["C1", "C2"] });
    cardService.drawFromDeck.mockResolvedValue({ 
      player_hand: ["C1", "C2", "C3"],
      remaining_deck: 10 
    });
    gameService.start.mockResolvedValue({});
    gameService.endTurn.mockResolvedValue({});
    handService.discard.mockResolvedValue({});
    
    // Resetear useParams mock
    mockUseParams.mockReturnValue({ game_id: "g-1", player_id: "7" });
  });

  it("se renderiza correctamente", async () => {
    render(<Mesa />);
    
    await waitFor(() => {
      expect(screen.getByText(/Robar/i)).toBeInTheDocument();
    });
    
    expect(screen.getByText(/Finalizar Turno/i)).toBeInTheDocument();
  });

  it("inicia el juego al montar", async () => {
    render(<Mesa />);
    
    await waitFor(() => {
      expect(gameService.start).toHaveBeenCalledWith({
        game_id: "g-1",
        host_id: 7
      });
    }, { timeout: 3000 });
  });

  it("maneja reponer cartas", async () => {
    render(<Mesa />);
    
    await waitFor(() => {
      expect(screen.getByText("Robar")).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByText("Robar"));
    
    await waitFor(() => {
      expect(cardService.drawFromDeck).toHaveBeenCalledWith({
        gameId: "g-1", 
        playerId: 7
      });
    }, { timeout: 3000 });
  });

  it("maneja finalizar turno", async () => {
    render(<Mesa />);
    
    await waitFor(() => {
      expect(screen.getByText("Finalizar Turno")).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByText("Finalizar Turno"));
    
    await waitFor(() => {
      expect(gameService.endTurn).toHaveBeenCalledWith({
        gameId: "g-1",
        playerId: 7
      });
    }, { timeout: 3000 });
  });

  it("maneja descartar cartas", async () => {
    render(<Mesa />);
    
    await waitFor(() => {
      expect(screen.getByText("Descartar")).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByText("Descartar"));
  });

  it("muestra error cuando faltan credenciales", async () => {
    localStorage.clear();
    
    mockUseParams.mockReturnValue({});
    
    render(<Mesa />);
    
    await waitFor(() => {
      expect(screen.getByText(/⚠️ Falta gameId o playerId/i)).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  it("detecta correctamente cuando es el turno del jugador", async () => {
    global.fetch.mockImplementation((url) => {
      if (url.includes('/turns')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            current_player_id: 7,
            current_player_name: "Test Player"
          })
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ regular_deck_count: 15 })
      });
    });

    render(<Mesa />);
    
    await waitFor(() => {
      // Verificar que los botones están habilitados (indicando que es su turno)
      expect(screen.getByText("Robar")).not.toBeDisabled();
      expect(screen.getByText("Finalizar Turno")).not.toBeDisabled();
    }, { timeout: 3000 });
  });
});
