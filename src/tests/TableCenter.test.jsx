import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import TableCenter from "../components/TableCenter.jsx";

describe("TableCenter", () => {
  it("muestra cartas MAZO y DESCARTE", () => {
    render(<TableCenter remainingDeck={10} />);
    // Busca la imagen del mazo por su atributo alt
    expect(screen.getByAltText("card_back")).toBeInTheDocument();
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
});
