import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EndOverlay from "../components/mesa/EndOverlay";

describe("EndOverlay", () => {
  let mockOnBackToLobby;

  beforeEach(() => {
    mockOnBackToLobby = vi.fn();
  });

  it("no renderiza nada cuando visible es false", () => {
    const { container } = render(
      <EndOverlay
        visible={false}
        winner="Alice"
        reason="Partida completada"
        onBackToLobby={mockOnBackToLobby}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it("renderiza el overlay cuando visible es true", () => {
    render(
      <EndOverlay
        visible={true}
        winner="Alice"
        reason="Partida completada"
        onBackToLobby={mockOnBackToLobby}
      />
    );

    expect(screen.getByText(/Partida Finalizada/i)).toBeInTheDocument();
  });

  it("muestra el ganador cuando se proporciona", () => {
    render(
      <EndOverlay
        visible={true}
        winner="Alice"
        reason="Partida completada"
        onBackToLobby={mockOnBackToLobby}
      />
    );

    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText(/Ganador/i)).toBeInTheDocument();
  });

  it("muestra 'Ganadores' en plural cuando hay múltiples ganadores", () => {
    render(
      <EndOverlay
        visible={true}
        winner="Alice, Bob, Charlie"
        reason="Empate triple"
        onBackToLobby={mockOnBackToLobby}
      />
    );

    expect(screen.getByText(/Ganadores/i)).toBeInTheDocument();
    expect(screen.getByText("Alice, Bob, Charlie")).toBeInTheDocument();
  });

  it("muestra la razón cuando se proporciona", () => {
    render(
      <EndOverlay
        visible={true}
        winner="Bob"
        reason="Victoria por sets completos"
        onBackToLobby={mockOnBackToLobby}
      />
    );

    expect(screen.getByText("Victoria por sets completos")).toBeInTheDocument();
  });

  it("renderiza el botón de volver al lobby cuando onBackToLobby es una función", () => {
    render(
      <EndOverlay
        visible={true}
        winner="Alice"
        reason="Partida completada"
        onBackToLobby={mockOnBackToLobby}
      />
    );

    const button = screen.getByRole("button", { name: /Volver al Lobby/i });
    expect(button).toBeInTheDocument();
  });

  it("no renderiza el botón cuando onBackToLobby no es una función", () => {
    render(
      <EndOverlay
        visible={true}
        winner="Alice"
        reason="Partida completada"
        onBackToLobby={null}
      />
    );

    expect(screen.queryByRole("button", { name: /Volver al Lobby/i })).not.toBeInTheDocument();
  });

  it("llama a onBackToLobby al hacer clic en el botón", async () => {
    render(
      <EndOverlay
        visible={true}
        winner="Alice"
        reason="Partida completada"
        onBackToLobby={mockOnBackToLobby}
      />
    );

    const button = screen.getByRole("button", { name: /Volver al Lobby/i });
    await userEvent.click(button);

    expect(mockOnBackToLobby).toHaveBeenCalledTimes(1);
  });

  it("renderiza correctamente sin razón", () => {
    render(
      <EndOverlay
        visible={true}
        winner="Charlie"
        reason={null}
        onBackToLobby={mockOnBackToLobby}
      />
    );

    expect(screen.getByText("Charlie")).toBeInTheDocument();
    expect(screen.getByText(/Partida Finalizada/i)).toBeInTheDocument();
  });

  it("renderiza correctamente sin ganador", () => {
    render(
      <EndOverlay
        visible={true}
        winner={null}
        reason="Partida cancelada"
        onBackToLobby={mockOnBackToLobby}
      />
    );

    expect(screen.getByText("Partida cancelada")).toBeInTheDocument();
    expect(screen.queryByText(/Ganador/i)).not.toBeInTheDocument();
  });

  it("maneja hover en el botón correctamente", async () => {
    render(
      <EndOverlay
        visible={true}
        winner="Alice"
        reason="Partida completada"
        onBackToLobby={mockOnBackToLobby}
      />
    );

    const button = screen.getByRole("button", { name: /Volver al Lobby/i });
    
    // Trigger mouse enter
    await userEvent.hover(button);
    
    // El botón debería existir y ser clickeable
    expect(button).toBeInTheDocument();
  });

  it("renderiza el overlay con todos los elementos cuando visible es true", () => {
    render(
      <EndOverlay
        visible={true}
        winner="TestWinner"
        reason="TestReason"
        onBackToLobby={mockOnBackToLobby}
      />
    );

    expect(screen.getByText(/Partida Finalizada/i)).toBeInTheDocument();
    expect(screen.getByText("TestReason")).toBeInTheDocument();
    expect(screen.getByText("TestWinner")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Volver al Lobby/i })).toBeInTheDocument();
  });
});
