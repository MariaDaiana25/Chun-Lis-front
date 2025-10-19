import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import TableCenter from "../components/TableCenter.jsx";

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("TableCenter", () => {
  it("muestra cartas MAZO y DESCARTE", () => {
    render(<TableCenter remainingDeck={10} />);
    // Busca la imagen del mazo por su atributo alt
    expect(screen.getByAltText("card_back")).toBeInTheDocument();
    // Busca la carta del mazo por alt
    expect(screen.getByAltText("card_back")).toBeInTheDocument();
    // Busca el texto DESCARTE
    expect(screen.getByText("DESCARTE")).toBeInTheDocument();
  });

  it("muestra contador cuando remainingDeck es numérico", () => {
    render(<TableCenter remainingDeck={7} />);
    expect(screen.getByText(/Quedan: 7/i)).toBeInTheDocument();
  });

  it("muestra '-' cuando remainingDeck es desconocido", () => {
    render(<TableCenter remainingDeck={null} />);
    expect(screen.getByText(/Quedan: -/i)).toBeInTheDocument();
  });

  it("muestra 'Partida terminada' cuando remainingDeck <= 0", () => {
    render(<TableCenter remainingDeck={0} />);
    expect(screen.getByText(/Partida terminada/i)).toBeInTheDocument();
  });

  it("discard modal does not show set cards", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      json: async () => ({ last_discarded_cards_id: [] }),
    });

    render(
      <TableCenter
        gameId="test-game"
        playerId={1}
        discardAmount={3}
        mesaSets={[{ playerId: 1, playerName: "P1", cards: ["A", "B", "C"] }]}
      />
    );

    fireEvent.click(screen.getByText(/DESCARTE/i));

    await waitFor(() => {
      expect(screen.queryByText("A")).not.toBeInTheDocument();
      expect(screen.queryByText("B")).not.toBeInTheDocument();
      expect(screen.queryByText("C")).not.toBeInTheDocument();
    });
  });

  it("discarded card appears in discard pile", async () => {
    vi.spyOn(global, "fetch").mockResolvedValueOnce({
      json: async () => ({ last_discarded_cards_id: ["D"] }),
    });

    render(<TableCenter gameId="test-game" playerId={1} discardAmount={3} />);

    fireEvent.click(screen.getByText(/DESCARTE/i));

    expect(await screen.findByText("D")).toBeInTheDocument();
  });

  it("shows error message when fetch fails", async () => {
    vi.spyOn(global, "fetch").mockRejectedValueOnce(new Error("Network error"));

    render(<TableCenter gameId="test-game" playerId={1} discardAmount={3} />);

    fireEvent.click(screen.getByText(/DESCARTE/i));

    expect(
      await screen.findByText(/No se puede cargar el descarte/i)
    ).toBeInTheDocument();
  });
});
