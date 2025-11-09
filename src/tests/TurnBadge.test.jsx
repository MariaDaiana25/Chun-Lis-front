import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import TurnBadge from "../components/mesa/TurnBadge";

describe("TurnBadge", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it("muestra el nombre del jugador actual cuando se proporciona", () => {
    render(<TurnBadge currentPlayerName="Alice" isMyTurn={false} />);
    
    expect(screen.getByText(/Jugador en turno:/)).toBeInTheDocument();
    expect(screen.getByText(/Alice/)).toBeInTheDocument();
    expect(screen.getByText(/Esperando.../)).toBeInTheDocument();
  });

  it("muestra mensaje especial cuando es el turno del jugador", () => {
    localStorage.setItem("player_name", "TestPlayer");
    
    render(<TurnBadge currentPlayerName="TestPlayer" isMyTurn={true} />);
    
    expect(screen.getByText(/¡ES TU TURNO!/)).toBeInTheDocument();
  });

  it("obtiene el nombre del localStorage cuando isMyTurn es true y no hay currentPlayerName", () => {
    localStorage.setItem("player_name", "LocalPlayer");
    
    render(<TurnBadge currentPlayerName="" isMyTurn={true} />);
    
    expect(screen.getByText(/LocalPlayer/)).toBeInTheDocument();
    expect(screen.getByText(/¡ES TU TURNO!/)).toBeInTheDocument();
  });

  it("muestra guion cuando no hay nombre disponible", () => {
    render(<TurnBadge currentPlayerName="" isMyTurn={false} />);
    
    const element = screen.getByText(/Jugador en turno:/);
    expect(element.textContent).toContain("-");
  });

  it("muestra el texto de acciones libres", () => {
    render(<TurnBadge currentPlayerName="Alice" isMyTurn={false} />);
    
    expect(screen.getByText(/Acciones libres: Robar \/ Descartar/)).toBeInTheDocument();
  });

  it("muestra 'Esperando...' cuando no es el turno del jugador y hay un nombre", () => {
    render(<TurnBadge currentPlayerName="OtherPlayer" isMyTurn={false} />);
    
    expect(screen.getByText(/Esperando.../)).toBeInTheDocument();
    expect(screen.queryByText(/¡ES TU TURNO!/)).not.toBeInTheDocument();
  });

  it("maneja correctamente cuando currentPlayerName es null", () => {
    localStorage.setItem("player_name", "StoredName");
    
    render(<TurnBadge currentPlayerName={null} isMyTurn={true} />);
    
    expect(screen.getByText(/StoredName/)).toBeInTheDocument();
  });
});
