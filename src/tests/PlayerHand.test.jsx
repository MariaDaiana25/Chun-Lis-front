import { render, screen } from "@testing-library/react";
import React from "react";
import PlayerHand from "../components/mesa/PlayerHand.jsx";
import { vi } from "vitest";

// Mock de los assets
vi.mock("../assets/cards/03-secret_murderer.png", () => ({
  default: "murderer.png",
}));
vi.mock("../assets/cards/06-secret_back.png", () => ({ default: "back.png" }));
vi.mock("../assets/cards/04-secret_accomplice.png", () => ({
  default: "accomplice.png",
}));

describe("PlayerHand WebSocket secrets integration", () => {
  it("muestra la carta de asesino cuando el secreto es 'You're the Murderer!!'", async () => {
    render(
      <PlayerHand
        secrets={["You're the Murderer!!", "Secret", "Secret"]}
        showOwnSecrets={true} // 👈 Cambio aquí
      />
    );
    const img = screen.getByAltText("Secreto 1");
    expect(img).toHaveAttribute("src", "murderer.png");
  });

  it("muestra el back si no se deben mostrar los secretos", async () => {
    render(
      <PlayerHand
        secrets={["You're the Murderer!!", "Secret", "Secret"]}
        showOwnSecrets={false} // 👈 Cambio aquí
      />
    );
    const img = screen.getByAltText("Secreto 1");
    expect(img).toHaveAttribute("src", "back.png");
  });

  it("muestra la carta de cómplice cuando el secreto es 'You're the Accomplice!'", async () => {
    render(
      <PlayerHand
        secrets={["You're the Accomplice!", "Secret", "Secret"]}
        showOwnSecrets={true} // 👈 Cambio aquí
      />
    );
    const img = screen.getByAltText("Secreto 1");
    expect(img).toHaveAttribute("src", "accomplice.png");
  });

  it("muestra la carta genérica cuando el secreto es 'Secret'", async () => {
    render(
      <PlayerHand 
        secrets={["Secret", "Secret", "Secret"]} 
        showOwnSecrets={true} // 👈 Cambio aquí
      />
    );
    const img = screen.getByAltText("Secreto 1");
    expect(img).toHaveAttribute("src", "back.png");
  });
});

it("habilita/deshabilita botones según props", () => {
  render(
    <PlayerHand
      hand={[
        { id: "1", t: "C1", fromServer: true },
        { id: "2", t: "C2", fromServer: true },
      ]}
      selectedIds={[]}
      onToggle={() => {}}
      onDescartar={() => {}}
      onReponer={() => {}}
      onEndTurn={() => {}}
      needToFull={0}
      isMyTurn={true}
      disableDraw={true}
      disableDiscard={true}
      disableEndTurn={false}
      loading={false}
      errorText=""
      secrets={["S1", "S2", "S3"]}
    />
  );

  expect(screen.getByRole("button", { name: /Descartar/i })).toBeDisabled();
  expect(screen.getByRole("button", { name: /Robar/i })).toBeDisabled();
  expect(
    screen.getByRole("button", { name: /Finalizar Turno/i })
  ).toBeEnabled();
});
