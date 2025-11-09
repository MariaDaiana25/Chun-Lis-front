import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StealSetButton from "../components/mesa/StealSetButton";

// Mock de window.alert
global.alert = vi.fn();

describe("StealSetButton", () => {
  let mockOnStealSet;

  beforeEach(() => {
    vi.clearAllMocks();
    mockOnStealSet = vi.fn().mockResolvedValue({ success: true });
  });

  it("no renderiza el botón si playerHasAnotherVictim es false", () => {
    render(
      <StealSetButton
        targetPlayerId={1}
        setIndex={0}
        onStealSet={mockOnStealSet}
        playerHasAnotherVictim={false}
      />
    );

    expect(screen.queryByRole("button", { name: /Robar Set/i })).not.toBeInTheDocument();
  });

  it("renderiza el botón si playerHasAnotherVictim es true", () => {
    render(
      <StealSetButton
        targetPlayerId={1}
        setIndex={0}
        onStealSet={mockOnStealSet}
        playerHasAnotherVictim={true}
      />
    );

    expect(screen.getByRole("button", { name: /Robar Set/i })).toBeInTheDocument();
  });

  it("muestra modal de confirmación al hacer clic en el botón", async () => {
    render(
      <StealSetButton
        targetPlayerId={1}
        setIndex={0}
        onStealSet={mockOnStealSet}
        playerHasAnotherVictim={true}
      />
    );

    const button = screen.getByRole("button", { name: /Robar Set/i });
    await userEvent.click(button);

    expect(screen.getByText(/Confirmar Robo/i)).toBeInTheDocument();
    expect(screen.getByText(/¿Estás seguro de que quieres robar este set/i)).toBeInTheDocument();
  });

  it("llama a onStealSet con los parámetros correctos al confirmar", async () => {
    render(
      <StealSetButton
        targetPlayerId={42}
        setIndex={3}
        onStealSet={mockOnStealSet}
        playerHasAnotherVictim={true}
      />
    );

    // Abrir modal
    const stealButton = screen.getByRole("button", { name: /Robar Set/i });
    await userEvent.click(stealButton);

    // Confirmar
    const confirmButtons = screen.getAllByRole("button", { name: /Robar Set/i });
    const confirmButton = confirmButtons[1]; // El segundo botón es el del modal
    await userEvent.click(confirmButton);

    expect(mockOnStealSet).toHaveBeenCalledWith(42, 3);
  });

  it("cierra el modal al hacer clic en Cancelar", async () => {
    render(
      <StealSetButton
        targetPlayerId={1}
        setIndex={0}
        onStealSet={mockOnStealSet}
        playerHasAnotherVictim={true}
      />
    );

    // Abrir modal
    const stealButton = screen.getByRole("button", { name: /Robar Set/i });
    await userEvent.click(stealButton);

    expect(screen.getByText(/Confirmar Robo/i)).toBeInTheDocument();

    // Cancelar
    const cancelButton = screen.getByRole("button", { name: /Cancelar/i });
    await userEvent.click(cancelButton);

    expect(screen.queryByText(/Confirmar Robo/i)).not.toBeInTheDocument();
  });

  it("cierra el modal después de confirmar", async () => {
    render(
      <StealSetButton
        targetPlayerId={1}
        setIndex={0}
        onStealSet={mockOnStealSet}
        playerHasAnotherVictim={true}
      />
    );

    // Abrir modal
    const stealButton = screen.getByRole("button", { name: /Robar Set/i });
    await userEvent.click(stealButton);

    // Confirmar
    const confirmButtons = screen.getAllByRole("button", { name: /Robar Set/i });
    const confirmButton = confirmButtons[1];
    await userEvent.click(confirmButton);

    // Esperar a que el modal se cierre
    expect(screen.queryByText(/Confirmar Robo/i)).not.toBeInTheDocument();
  });

  it("deshabilita el botón cuando disabled es true", () => {
    render(
      <StealSetButton
        targetPlayerId={1}
        setIndex={0}
        onStealSet={mockOnStealSet}
        playerHasAnotherVictim={true}
        disabled={true}
      />
    );

    const button = screen.getByRole("button", { name: /Robar Set/i });
    expect(button).toBeDisabled();
  });

  it("maneja errores en onStealSet sin romper", async () => {
    const mockError = vi.fn().mockRejectedValue(new Error("Network error"));

    render(
      <StealSetButton
        targetPlayerId={1}
        setIndex={0}
        onStealSet={mockError}
        playerHasAnotherVictim={true}
      />
    );

    // Abrir modal
    const stealButton = screen.getByRole("button", { name: /Robar Set/i });
    await userEvent.click(stealButton);

    // Confirmar
    const confirmButtons = screen.getAllByRole("button", { name: /Robar Set/i });
    const confirmButton = confirmButtons[1];
    await userEvent.click(confirmButton);

    // El modal debería cerrarse incluso si hay error
    expect(screen.queryByText(/Confirmar Robo/i)).not.toBeInTheDocument();
  });

  it("tiene el atributo title correcto", () => {
    render(
      <StealSetButton
        targetPlayerId={1}
        setIndex={0}
        onStealSet={mockOnStealSet}
        playerHasAnotherVictim={true}
      />
    );

    const button = screen.getByRole("button", { name: /Robar Set/i });
    expect(button).toHaveAttribute("title", "Robar este set con 'Another Victim'");
  });
});
