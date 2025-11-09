import { describe, it, expect, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import DeckStatus from "../components/DeckStatus.jsx";

describe("DeckStatus", () => {
  const gameId = "game-123";

  it("lee el contador inicial desde localStorage", () => {
    localStorage.setItem(`deck_remaining_${gameId}`, "9");
    render(<DeckStatus gameId={gameId} />);
    expect(screen.getByText(/Mazo: 9/i)).toBeInTheDocument();
  });

  it("reacciona al evento 'deck:update' y muestra Partida terminada", () => {
    render(<DeckStatus gameId={gameId} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent("deck:update", { detail: { gameId, remaining: 0 } })
      );
    });
    expect(screen.getByText(/Partida terminada/i)).toBeInTheDocument();
  });

  it("llama onFinished cuando remaining llega a 0", () => {
    const onFinished = vi.fn();
    render(<DeckStatus gameId={gameId} onFinished={onFinished} />);
    act(() => {
      window.dispatchEvent(
        new CustomEvent("deck:update", { detail: { gameId, remaining: 0 } })
      );
    });
    expect(onFinished).toHaveBeenCalledTimes(1);
  });

  it("muestra '—' cuando el valor es desconocido", () => {
    localStorage.removeItem(`deck_remaining_${gameId}`);
    render(<DeckStatus gameId={gameId} />);
    expect(screen.getByText(/Mazo: —/i)).toBeInTheDocument();
  });
});
