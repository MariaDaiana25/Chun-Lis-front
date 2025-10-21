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
});
