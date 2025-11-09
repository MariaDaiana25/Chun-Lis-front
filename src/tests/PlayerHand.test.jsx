// src/tests/PlayerHand.test.jsx
import { vi, describe, it, beforeEach, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import React from "react";

// Mocks virtuales (por si el bundler no resuelve assets en test)
vi.mock("../../assets/cards/06-secret_back.png", () => ({ default: "back.png" }), { virtual: true });
vi.mock("../../assets/cards/03-secret_murderer.png", () => ({ default: "murderer.png" }), { virtual: true });
vi.mock("../../assets/cards/04-secret_accomplice.png", () => ({ default: "accomplice.png" }), { virtual: true });

import PlayerHand from "../components/mesa/PlayerHand.jsx";

beforeEach(() => vi.restoreAllMocks());

describe("PlayerHand WebSocket secrets integration", () => {
  it("muestra murderer.png cuando es 'You're the Murderer!!'", () => {
    render(<PlayerHand secrets={["You're the Murderer!!"]} isMyTurn={true} showOwnSecrets={true} />);
    const img = screen.getByAltText(/Secreto 1/i);
    expect(img.getAttribute("src")).toMatch(/(?:^|\/)(murderer\.png|03-secret_murderer\.png)$/i);
  });

  it("muestra back.png si NO es el turno", () => {
    render(<PlayerHand secrets={["You're the Murderer!!"]} isMyTurn={false} showOwnSecrets={false} />);
    const img = screen.getByAltText(/Secreto 1/i);
    expect(img.getAttribute("src")).toMatch(/(?:^|\/)(back\.png|06-secret_back\.png)$/i);
  });

  it("muestra accomplice.png cuando es 'You're the Accomplice!'", () => {
    render(<PlayerHand secrets={["You're the Accomplice!"]} isMyTurn={true} showOwnSecrets={true} />);
    const img = screen.getByAltText(/Secreto 1/i);
    expect(img.getAttribute("src")).toMatch(/(?:^|\/)(accomplice\.png|04-secret_accomplice\.png)$/i);
  });

  it("muestra back.png para 'Secret' genérico", () => {
    render(<PlayerHand secrets={["Secret"]} isMyTurn={true} showOwnSecrets={true} />);
    const img = screen.getByAltText(/Secreto 1/i);
    expect(img.getAttribute("src")).toMatch(/(?:^|\/)(back\.png|06-secret_back\.png)$/i);
  });

  it("renderiza las cartas de la mano correctamente", () => {
    const mockHand = [
      { id: 1, t: "Card 1", type: "character", characterData: { name: "Alice" } },
      { id: 2, t: "Card 2", type: "weapon", characterData: null },
    ];
    render(<PlayerHand hand={mockHand} secrets={["S1"]} />);

    expect(screen.getByText("Card 1")).toBeInTheDocument();
    expect(screen.getByText("Card 2")).toBeInTheDocument();
  });

  it("muestra mensaje de carga cuando loading es true", () => {
    render(<PlayerHand secrets={["S1"]} loading={true} />);
    expect(screen.getByText("Cargando...")).toBeInTheDocument();
  });

  it("muestra mensaje de error cuando errorText tiene valor", () => {
    render(<PlayerHand secrets={["S1"]} errorText="Error de conexión" />);
    expect(screen.getByText("Error de conexión")).toBeInTheDocument();
  });

  it("renderiza todos los botones de control", () => {
    render(<PlayerHand secrets={["S1"]} />);

    expect(screen.getByRole("button", { name: /Robar/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Descartar/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Finalizar Turno/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Jugar Set/i })).toBeInTheDocument();
  });

  it("deshabilita el botón Robar cuando disableDraw es true", () => {
    render(<PlayerHand secrets={["S1"]} disableDraw={true} />);
    const robarButton = screen.getByRole("button", { name: /Robar/i });
    expect(robarButton).toBeDisabled();
  });

  it("deshabilita el botón Descartar cuando no hay cartas seleccionadas", () => {
    render(<PlayerHand secrets={["S1"]} selectedIds={[]} />);
    const descartarButton = screen.getByRole("button", { name: /Descartar/i });
    expect(descartarButton).toBeDisabled();
  });

  it("deshabilita el botón Finalizar Turno cuando disableEndTurn es true", () => {
    render(<PlayerHand secrets={["S1"]} disableEndTurn={true} />);
    const endTurnButton = screen.getByRole("button", { name: /Finalizar Turno/i });
    expect(endTurnButton).toBeDisabled();
  });

  it("deshabilita el botón Jugar Set cuando disableJugarSet es true", () => {
    render(<PlayerHand secrets={["S1"]} disableJugarSet={true} selectedIds={[1]} />);
    const jugarSetButton = screen.getByRole("button", { name: /Jugar Set/i });
    expect(jugarSetButton).toBeDisabled();
  });

  it("muestra el número de cartas que faltan en el botón Robar", () => {
    render(<PlayerHand secrets={["S1"]} needToFull={3} />);
    expect(screen.getByText(/Robar \(\+3\)/i)).toBeInTheDocument();
  });

  it("muestra el número de cartas seleccionadas en el botón Descartar", () => {
    render(<PlayerHand secrets={["S1"]} selectedIds={[1, 2]} />);
    expect(screen.getByText(/Descartar \(2\)/i)).toBeInTheDocument();
  });

  it("muestra el icono de ojo en secretos revelados", () => {
    render(<PlayerHand secrets={["S1", "S2"]} revealedSecretIndexes={[0]} />);
    const container = screen.getByAltText("Secreto 1").parentElement;
    expect(container.textContent).toContain("👁️");
  });

  it("renderiza correctamente con una mano vacía", () => {
    render(<PlayerHand hand={[]} secrets={["S1"]} />);
    expect(screen.getByRole("button", { name: /Robar/i })).toBeInTheDocument();
  });

  it("llama a onToggle al hacer clic en una carta", async () => {
    const mockOnToggle = vi.fn();
    const mockHand = [
      { id: 1, t: "Card 1", type: "character", characterData: { name: "Alice" } },
    ];
    
    const { container } = render(
      <PlayerHand hand={mockHand} secrets={["S1"]} onToggle={mockOnToggle} />
    );

    const card = screen.getByText("Card 1");
    await card.click();

    expect(mockOnToggle).toHaveBeenCalledWith(1);
  });

  it("renderiza cartas con selección", () => {
    const mockHand = [
      { id: 1, t: "Card 1", type: "character", characterData: null },
      { id: 2, t: "Card 2", type: "weapon", characterData: null },
    ];
    
    render(
      <PlayerHand hand={mockHand} secrets={["S1"]} selectedIds={[1]} />
    );

    // Verificar que las cartas se renderizan
    expect(screen.getByText("Card 1")).toBeInTheDocument();
    expect(screen.getByText("Card 2")).toBeInTheDocument();
  });

  it("no llama a onSecretSelect si no se proporciona la función", async () => {
    render(
      <PlayerHand secrets={["S1", "S2"]} onSecretSelect={null} />
    );

    const secretImages = screen.getAllByAltText(/Secreto \d+/);
    // Simplemente verificar que no hay error al hacer clic
    await secretImages[0].click();
    
    // No debería haber errores
    expect(secretImages[0]).toBeInTheDocument();
  });

  it("muestra secretos con showOwnSecrets true", () => {
    render(
      <PlayerHand 
        secrets={["You're the Murderer!!", "S2"]} 
        showOwnSecrets={true} 
      />
    );

    const img = screen.getByAltText(/Secreto 1/i);
    expect(img.getAttribute("src")).toMatch(/murderer/i);
  });

  it("oculta secretos con showOwnSecrets false", () => {
    render(
      <PlayerHand 
        secrets={["You're the Murderer!!", "S2"]} 
        showOwnSecrets={false} 
      />
    );

    const img = screen.getByAltText(/Secreto 1/i);
    expect(img.getAttribute("src")).toMatch(/back/i);
  });

  it("maneja múltiples secretos revelados correctamente", () => {
    render(
      <PlayerHand 
        secrets={["S1", "S2", "S3"]} 
        revealedSecretIndexes={[0, 2]} 
      />
    );

    const container1 = screen.getByAltText("Secreto 1").parentElement;
    const container3 = screen.getByAltText("Secreto 3").parentElement;
    
    expect(container1.textContent).toContain("👁️");
    expect(container3.textContent).toContain("👁️");
  });

  it("no permite descartar cuando disableDiscard es true y hay cartas seleccionadas", () => {
    render(
      <PlayerHand 
        secrets={["S1"]} 
        selectedIds={[1, 2]} 
        disableDiscard={true} 
      />
    );

    const descartarButton = screen.getByRole("button", { name: /Descartar/i });
    expect(descartarButton).toBeDisabled();
  });

  it("no permite jugar set cuando no hay cartas seleccionadas", () => {
    render(
      <PlayerHand secrets={["S1"]} selectedIds={[]} />
    );

    const jugarSetButton = screen.getByRole("button", { name: /Jugar Set/i });
    expect(jugarSetButton).toBeDisabled();
  });

  it("muestra el cursor pointer en secretos no revelados cuando onSecretSelect está definido", () => {
    render(
      <PlayerHand 
        secrets={["S1", "S2"]} 
        onSecretSelect={vi.fn()} 
        revealedSecretIndexes={[]} 
      />
    );

    const secretImage = screen.getByAltText("Secreto 1");
    expect(secretImage).toHaveStyle({ cursor: "pointer" });
  });

  it("muestra el cursor default en secretos revelados", () => {
    render(
      <PlayerHand 
        secrets={["S1", "S2"]} 
        onSecretSelect={vi.fn()} 
        revealedSecretIndexes={[0]} 
      />
    );

    const secretImage = screen.getByAltText("Secreto 1");
    expect(secretImage).toHaveStyle({ cursor: "default" });
  });
});
