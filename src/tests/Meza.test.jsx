import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import React from "react";

import Mesa from "../pages/Mesa.jsx";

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

// Mock de servicios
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

// Mock de useMesaGame hook
const mockUseMesaGame = vi.fn();
vi.mock("../hooks/useMesaGame.js", () => ({
  useMesaGame: (props) => mockUseMesaGame(props),
}));

// Mock de componentes hijos
vi.mock("../components/TableCenter.jsx", () => ({ 
  default: () => <div>TableCenter</div> 
}));

vi.mock("../components/mesa/PlayerHand.jsx", () => ({ 
  default: (props) => (
    <div>
      PlayerHand
      <button 
        onClick={props.onReponer} 
        data-testid="robar-btn"
        disabled={props.disableDraw}
      >
        Robar (+3)
      </button>
      <button 
        onClick={props.onPassAction} 
        data-testid="pasar-btn"
        disabled={props.disablePass}
      >
        Pasar acción
      </button>
      <button 
        onClick={props.onDescartar} 
        data-testid="descartar-btn"
        disabled={props.disableDiscard}
      >
        Descartar
      </button>
      <button 
        onClick={props.onEndTurn} 
        data-testid="finalizar-turno-btn"
        disabled={props.disableEndTurn}
      >
        Finalizar Turno
      </button>
    </div>
  )
}));

vi.mock("../components/DraftView.jsx", () => ({ 
  default: () => <div>DraftView</div> 
}));

vi.mock("../components/mesa/OpponentHud.jsx", () => ({ 
  default: () => <div>OpponentHud</div> 
}));

vi.mock("../components/mesa/TurnBadge.jsx", () => ({ 
  default: () => <div>TurnBadge</div> 
}));

vi.mock("../components/mesa/EndOverlay.jsx", () => ({ 
  default: () => <div>EndOverlay</div> 
}));

vi.mock("../components/Card.jsx", () => ({ 
  default: () => <div>Card</div> 
}));

// Importar los mocks después de definir vi.mock
const { handService, cardService, gameService } = await import("../services/apiService.js");

describe("Mesa - Tests Finales", () => {
  const defaultMockState = {
    myHand: [],
    selected: [],
    setSelected: vi.fn(),
    remainingDeck: 15,
    finished: false,
    winner: null,
    currentPlayerName: "Test Player",
    isMyTurn: true,
    loading: false,
    error: null,
    mesaSets: [],
    draftCards: [],
    draftLoading: false,
    draftError: null,
    mySecrets: [],
    showTurnEnded: false,
  };

  const defaultMockActions = {
    onReponer: vi.fn(),
    onDescartar: vi.fn(),
    onJugarSet: vi.fn(),
    onEndTurn: vi.fn(),
  };

  const defaultMockHelpers = {
    HAND_TARGET: 5,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("partida_id", "g-1");
    localStorage.setItem("player_id", "7");
    
    // Configurar el mock del hook
    mockUseMesaGame.mockReturnValue({
      state: defaultMockState,
      actions: defaultMockActions,
      helpers: defaultMockHelpers,
    });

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
      expect(screen.getByTestId("robar-btn")).toBeInTheDocument();
    });
    
    expect(screen.getByTestId("finalizar-turno-btn")).toBeInTheDocument();
  });

  it("maneja reponer cartas", async () => {
    render(<Mesa />);
    
    await waitFor(() => {
      expect(screen.getByTestId("robar-btn")).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByTestId("robar-btn"));
    
    await waitFor(() => {
      expect(defaultMockActions.onReponer).toHaveBeenCalled();
    });
  });

  it("maneja finalizar turno", async () => {
    render(<Mesa />);
    
    await waitFor(() => {
      expect(screen.getByTestId("finalizar-turno-btn")).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByTestId("finalizar-turno-btn"));
    
    await waitFor(() => {
      expect(defaultMockActions.onEndTurn).toHaveBeenCalled();
    });
  });

  it("maneja descartar cartas", async () => {
    render(<Mesa />);
    
    await waitFor(() => {
      expect(screen.getByTestId("descartar-btn")).toBeInTheDocument();
    });
    
    fireEvent.click(screen.getByTestId("descartar-btn"));
    
    await waitFor(() => {
      expect(defaultMockActions.onDescartar).toHaveBeenCalled();
    });
  });

  it("muestra error cuando faltan credenciales", async () => {
    localStorage.clear();
    mockUseParams.mockReturnValue({});
    
    render(<Mesa />);
    
    await waitFor(() => {
      expect(screen.getByText(/⚠️ Falta gameId o playerId/i)).toBeInTheDocument();
    });
  });

  it("detecta correctamente cuando es el turno del jugador", async () => {
    // Simular que es el turno del jugador
    mockUseMesaGame.mockReturnValue({
      state: {
        ...defaultMockState,
        isMyTurn: true,
        currentPlayerName: "Test Player"
      },
      actions: defaultMockActions,
      helpers: defaultMockHelpers,
    });

    render(<Mesa />);
    
    await waitFor(() => {
      const robarBtn = screen.getByTestId("robar-btn");
      const finalizarBtn = screen.getByTestId("finalizar-turno-btn");
      
      expect(robarBtn).not.toBeDisabled();
      expect(finalizarBtn).not.toBeDisabled();
    });
  });

  it("deshabilita SOLO finalizar turno cuando no es el turno del jugador", async () => {
    // Simular que NO es el turno del jugador
    mockUseMesaGame.mockReturnValue({
      state: {
        ...defaultMockState,
        isMyTurn: false, // No es su turno
      },
      actions: defaultMockActions,
      helpers: defaultMockHelpers,
    });

    render(<Mesa />);
    
    await waitFor(() => {
      const robarBtn = screen.getByTestId("robar-btn");
      const finalizarBtn = screen.getByTestId("finalizar-turno-btn");
      
      // Según la lógica en Mesa.jsx:
      // - disableDraw = finished (solo depende de si la partida terminó)
      // - disableEndTurn = !isMyTurn || finished (depende del turno Y si la partida terminó)
      // Por lo tanto, cuando no es su turno:
      expect(robarBtn).not.toBeDisabled();    // Robar NO se deshabilita por el turno
      expect(finalizarBtn).toBeDisabled();    // Finalizar Turno SÍ se deshabilita
    });
  });

  it("deshabilita TODOS los botones cuando la partida terminó", async () => {
    // Simular que la partida terminó
    mockUseMesaGame.mockReturnValue({
      state: {
        ...defaultMockState,
        finished: true, // Partida terminada
        isMyTurn: true, // Aunque sea su turno, la partida terminó
      },
      actions: defaultMockActions,
      helpers: defaultMockHelpers,
    });

    render(<Mesa />);
    
    await waitFor(() => {
      const robarBtn = screen.getByTestId("robar-btn");
      const descartarBtn = screen.getByTestId("descartar-btn");
      const finalizarBtn = screen.getByTestId("finalizar-turno-btn");
      
      // Cuando la partida terminó, todos los botones deberían estar deshabilitados
      expect(robarBtn).toBeDisabled();
      expect(descartarBtn).toBeDisabled();
      expect(finalizarBtn).toBeDisabled();
    });
  });
});
