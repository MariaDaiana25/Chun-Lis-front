import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PlayerHand from "../components/PlayerHand.jsx";

describe("PlayerHand", () => {
  const hand = [
    { id: "c1", t: "C1" },
    { id: "c2", t: "C2" },
  ];

  it("renderiza cartas de la mano y secretos", () => {
    render(<PlayerHand hand={hand} secrets={["S1", "S2", "S3"]} />);
    expect(screen.getByText("C1")).toBeInTheDocument();
    expect(screen.getByText("C2")).toBeInTheDocument();
    expect(screen.getByText("S1")).toBeInTheDocument();
    expect(screen.getByText("S2")).toBeInTheDocument();
    expect(screen.getByText("S3")).toBeInTheDocument();
  });

  it("llama a onToggle al clickear una carta", async () => {
    const onToggle = vi.fn();
    render(<PlayerHand hand={hand} onToggle={onToggle} />);
    await userEvent.click(screen.getByText("C1"));
    expect(onToggle).toHaveBeenCalledWith("c1");
  });

  it("habilita/deshabilita botones según props", async () => {
    const onDescartar = vi.fn();
    const onReponer = vi.fn();

    // Sin seleccionadas ni necesidad de reponer
    const { rerender } = render(
      <PlayerHand
        hand={hand}
        selectedIds={[]}
        needToFull={0}
        onDescartar={onDescartar}
        onReponer={onReponer}
      />
    );

    expect(screen.getByRole("button", { name: /Descartar/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Reponer/i })).toBeDisabled();

    // Con seleccionadas y necesidad de reponer
    rerender(
      <PlayerHand
        hand={hand}
        selectedIds={["c1"]}
        needToFull={2}
        onDescartar={onDescartar}
        onReponer={onReponer}
      />
    );

    expect(screen.getByRole("button", { name: /Descartar \(1\)/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /Reponer \(\+2\)/i })).toBeEnabled();

    await userEvent.click(screen.getByRole("button", { name: /Descartar/i }));
    await userEvent.click(screen.getByRole("button", { name: /Reponer/i }));
    expect(onDescartar).toHaveBeenCalledTimes(1);
    expect(onReponer).toHaveBeenCalledTimes(1);
  });

  it("muestra loading y error", () => {
    const { rerender } = render(<PlayerHand loading errorText="" />);
    expect(screen.getByText(/Cargando/i)).toBeInTheDocument();

    rerender(<PlayerHand loading={false} errorText="Ups!" />);
    expect(screen.getByText("Ups!")).toBeInTheDocument();
  });
});
