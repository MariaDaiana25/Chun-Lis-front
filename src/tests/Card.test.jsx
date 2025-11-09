import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Card from "../components/Card.jsx";

describe("Card", () => {
  it("renderiza etiqueta y tamaño", () => {
    render(<Card label="C1" w={80} h={120} />);
    expect(screen.getByText("C1")).toBeInTheDocument();
  });

  it("aplica clase active cuando active=true", () => {
    const { container } = render(<Card label="C2" active />);
    expect(container.querySelector(".mesa-card.active")).toBeTruthy();
  });

  it("dispara onClick si se pasa handler", () => {
    const onClick = vi.fn();
    render(<Card label="C3" onClick={onClick} />);
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
