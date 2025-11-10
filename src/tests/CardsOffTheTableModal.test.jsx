import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CardsOffTheTableModal from "../components/mesa/CardsOffTheTableModal.jsx";


describe("CardsOffTheTableModal", () => {
  let onSelectPlayer;
  let onCancel;
  const mockPlayers = [
    { id: 1, name: "Alice" },
    { id: 2, name: "Bob" },
  ];

  beforeEach(() => {
    onSelectPlayer = vi.fn();
    onCancel = vi.fn();
  });

  it("no renderiza nada cuando show es false", () => {
    const { container } = render(
      <CardsOffTheTableModal
        show={false}
        playersList={mockPlayers}
        currentPlayerId={1}
        onSelectPlayer={onSelectPlayer}
        onCancel={onCancel}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("renderiza correctamente cuando show es true", () => {
    render(
      <CardsOffTheTableModal
        show={true}
        playersList={mockPlayers}
        currentPlayerId={1}
        onSelectPlayer={onSelectPlayer}
        onCancel={onCancel}
      />
    );

    expect(screen.getByText(/Cards off the table/i)).toBeInTheDocument();
    expect(screen.getByText(/Elige un jugador/i)).toBeInTheDocument();
    expect(screen.getByText(/Alice/i)).toBeInTheDocument();
    expect(screen.getByText(/Bob/i)).toBeInTheDocument();
    expect(screen.getByText(/Cancelar/i)).toBeInTheDocument();
  });

  it("llama a onSelectPlayer al hacer clic en un jugador", async () => {
    render(
      <CardsOffTheTableModal
        show={true}
        playersList={mockPlayers}
        currentPlayerId={1}
        onSelectPlayer={onSelectPlayer}
        onCancel={onCancel}
      />
    );

    const bobButton = screen.getByText("Bob");
    await userEvent.click(bobButton);
    expect(onSelectPlayer).toHaveBeenCalledWith(2);
  });

  it("llama a onCancel al hacer clic en el botón Cancelar", async () => {
    render(
      <CardsOffTheTableModal
        show={true}
        playersList={mockPlayers}
        currentPlayerId={1}
        onSelectPlayer={onSelectPlayer}
        onCancel={onCancel}
      />
    );

    const cancelButton = screen.getByText(/Cancelar/i);
    await userEvent.click(cancelButton);
    expect(onCancel).toHaveBeenCalled();
  });

  it("llama a onCancel al hacer clic fuera del contenido del modal", async () => {
    render(
      <CardsOffTheTableModal
        show={true}
        playersList={mockPlayers}
        currentPlayerId={1}
        onSelectPlayer={onSelectPlayer}
        onCancel={onCancel}
      />
    );

    const overlay = screen.getByText(/Cards off the table/i).closest(".modal-overlay");
    await userEvent.click(overlay);
    expect(onCancel).toHaveBeenCalled();
  });

  it("no dispara onCancel cuando se hace clic dentro del modal", async () => {
    render(
      <CardsOffTheTableModal
        show={true}
        playersList={mockPlayers}
        currentPlayerId={1}
        onSelectPlayer={onSelectPlayer}
        onCancel={onCancel}
      />
    );

    const modalContent = screen.getByText(/Cards off the table/i).closest(".modal-content");
    await userEvent.click(modalContent);
    expect(onCancel).not.toHaveBeenCalled();
  });
});

