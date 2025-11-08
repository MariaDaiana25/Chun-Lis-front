import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import DiscardModal from "./DiscardModal";

beforeEach(() => {
  global.fetch = vi.fn();
});
afterEach(() => {
  vi.resetAllMocks();
});

describe("DiscardModal", () => {
  it("muestra las 5 cartas del descarte cuando play-event responde correctamente", async () => {
    const mockCards = ["A", "B", "C", "D", "E"];
    fetch.mockResolvedValueOnce({
      json: async () => ({
        effect_applied: { available_cards: mockCards },
      }),
    });

    render(
      <DiscardModal
        gameId="1"
        playerId={1}
        pickMode={false}
        onClose={() => {}}
      />
    );

    // Espera a que se rendericen las cartas
    for (const card of mockCards) {
      await waitFor(() => expect(screen.getByText(card)).toBeInTheDocument());
    }
  });

  it("muestra mensaje de error si el backend responde con error", async () => {
    fetch.mockResolvedValueOnce({
      json: async () => ({ detail: "No se puede cargar el descarte." }),
    });

    render(
      <DiscardModal
        gameId="1"
        playerId={1}
        pickMode={false}
        onClose={() => {}}
      />
    );

    await waitFor(() =>
      expect(
        screen.getByText(/no se puede cargar el descarte/i)
      ).toBeInTheDocument()
    );
  });

  it("permite seleccionar y confirmar una carta en pickMode", async () => {
    const mockCards = ["A", "B", "C", "D", "E"];
    fetch.mockResolvedValueOnce({
      json: async () => ({
        effect_applied: { available_cards: mockCards },
      }),
    });
    const onPick = vi.fn();
    render(
      <DiscardModal
        gameId="1"
        playerId={1}
        pickMode={true}
        onClose={() => {}}
        onPick={onPick}
      />
    );
    // Espera a que se rendericen las cartas
    await waitFor(() => expect(screen.getByText("A")).toBeInTheDocument());
    // Selecciona la carta "C"
    fireEvent.click(screen.getByText("C"));
    // Confirma
    fireEvent.click(screen.getByText(/confirmar/i));
    expect(onPick).toHaveBeenCalledWith("C");
  });
});
