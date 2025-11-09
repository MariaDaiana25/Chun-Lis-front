import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import "@testing-library/jest-dom";
import DraftView from "./DraftView";

describe("DraftView - Social Disgrace", () => {
  const mockTakeDraftCard = vi.fn();
  const mockToggleDraftSelect = vi.fn();

  const baseDraftCards = [
    { id: "draft1", t: "Card A", label: "Card A" },
    { id: "draft2", t: "Card B", label: "Card B" },
    { id: "draft3", t: "Card C", label: "Card C" },
  ];

  const baseMyHand = [
    { id: "1", t: "Hand Card 1" },
    { id: "2", t: "Hand Card 2" },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Prop disableTake", () => {
    it("el botón está habilitado cuando disableTake es false", () => {
      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[0]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      const button = screen.getByText(/Tomar seleccionada/i);
      expect(button).not.toBeDisabled();
    });

    it("el botón está deshabilitado cuando disableTake es true", () => {
      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[0]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={true}
        />
      );

      const button = screen.getByText(/Tomar seleccionada/i);
      expect(button).toBeDisabled();
    });

    it("no llama a takeDraftCard cuando el botón está deshabilitado", () => {
      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[0]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={true}
        />
      );

      const button = screen.getByText(/Tomar seleccionada/i);
      fireEvent.click(button);

      expect(mockTakeDraftCard).not.toHaveBeenCalled();
    });

    it("llama a takeDraftCard cuando el botón está habilitado", () => {
      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[0]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      const button = screen.getByText(/Tomar seleccionada/i);
      fireEvent.click(button);

      expect(mockTakeDraftCard).toHaveBeenCalledTimes(1);
      expect(mockTakeDraftCard).toHaveBeenCalledWith(0);
    });
  });

  describe("Combinación de condiciones de deshabilitación", () => {
    it("está deshabilitado si isMyTurn es false, incluso si disableTake es false", () => {
      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={false}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[0]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      const button = screen.getByText(/Tomar seleccionada/i);
      expect(button).toBeDisabled();
    });

    it("está deshabilitado si la mano está llena (>= 6 cartas)", () => {
      const fullHand = Array.from({ length: 6 }, (_, i) => ({
        id: `card${i}`,
        t: `Card ${i}`,
      }));

      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={fullHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[0]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      const button = screen.getByText(/Tomar seleccionada/i);
      expect(button).toBeDisabled();
    });

    it("está deshabilitado si no hay carta seleccionada", () => {
      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      const button = screen.getByText(/Tomar seleccionada/i);
      expect(button).toBeDisabled();
    });

    it("está deshabilitado cuando loading es true", () => {
      render(
        <DraftView
          draftCards={[]}
          loading={true}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      // Durante loading muestra un estado diferente (hay 3 slots con "Cargando...")
      const loadingTexts = screen.getAllByText(/Cargando/i);
      expect(loadingTexts.length).toBeGreaterThan(0);
    });

    it("está habilitado solo cuando todas las condiciones son correctas Y disableTake es false", () => {
      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[1]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      const button = screen.getByText(/Tomar seleccionada/i);
      expect(button).not.toBeDisabled();
    });

    it("está deshabilitado cuando disableTake es true, aunque todas las demás condiciones sean correctas", () => {
      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[1]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={true}
        />
      );

      const button = screen.getByText(/Tomar seleccionada/i);
      expect(button).toBeDisabled();
    });
  });

  describe("Valor por defecto de disableTake", () => {
    it("funciona correctamente cuando disableTake no se pasa (valor por defecto false)", () => {
      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[0]}
          toggleDraftSelect={mockToggleDraftSelect}
        />
      );

      const button = screen.getByText(/Tomar seleccionada/i);
      expect(button).not.toBeDisabled();
    });
  });

  describe("Escenarios de desgracia social", () => {
    it("simula el comportamiento esperado: después de tomar 1 carta, disableTake se vuelve true", () => {
      const { rerender } = render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[0]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      // Primera toma - botón habilitado
      let button = screen.getByText(/Tomar seleccionada/i);
      expect(button).not.toBeDisabled();
      fireEvent.click(button);
      expect(mockTakeDraftCard).toHaveBeenCalledTimes(1);

      // Simular que el contador se incrementó y ahora disableTake es true
      rerender(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={[...baseMyHand, { id: "3", t: "Draft Card A" }]}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[1]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={true}
        />
      );

      // Segunda toma - botón deshabilitado
      button = screen.getByText(/Tomar seleccionada/i);
      expect(button).toBeDisabled();
    });
  });

  describe("Visualización de cartas", () => {
    it("muestra todas las cartas del draft", () => {
      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      // Verificar que se muestran las 3 cartas
      expect(screen.getByText(/Card A/i)).toBeInTheDocument();
      expect(screen.getByText(/Card B/i)).toBeInTheDocument();
      expect(screen.getByText(/Card C/i)).toBeInTheDocument();
    });

    it("permite seleccionar cartas con toggleDraftSelect", () => {
      render(
        <DraftView
          draftCards={baseDraftCards}
          loading={false}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      // Hacer clic en una carta (el primer slot)
      const cards = screen.getAllByText(/Card/);
      fireEvent.click(cards[0].closest(".draft-slot"));

      expect(mockToggleDraftSelect).toHaveBeenCalledWith(0);
    });
  });

  describe("Estados de error y carga", () => {
    it("muestra mensaje de error cuando hay un error", () => {
      render(
        <DraftView
          draftCards={[]}
          loading={false}
          error="Error loading draft cards"
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      expect(
        screen.getByText(/Error loading draft cards/i)
      ).toBeInTheDocument();
    });

    it("muestra estado de carga", () => {
      render(
        <DraftView
          draftCards={[]}
          loading={true}
          error={null}
          myHand={baseMyHand}
          isMyTurn={true}
          takeDraftCard={mockTakeDraftCard}
          draftSelected={[]}
          toggleDraftSelect={mockToggleDraftSelect}
          disableTake={false}
        />
      );

      const loadingElements = screen.getAllByText(/Cargando/i);
      expect(loadingElements.length).toBeGreaterThan(0);
    });
  });
});
