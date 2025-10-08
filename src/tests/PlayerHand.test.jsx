import { render, screen } from "@testing-library/react";
import React from "react";
import PlayerHand from "../components/PlayerHand.jsx";

it("habilita/deshabilita botones según props", () => {
  render(
    <PlayerHand
      hand={[{ id: "1", t: "C1", fromServer: true }, { id: "2", t: "C2", fromServer: true }]}
      selectedIds={[]}
      onToggle={() => {}}
      onDescartar={() => {}}
      onReponer={() => {}}
      onEndTurn={() => {}}
      needToFull={0}
      isMyTurn={true}
      disableDraw={true}          // 👈 fuerza Robar disabled
      disableDiscard={true}
      disableEndTurn={false}
      loading={false}
      errorText=""
      secrets={["S1", "S2", "S3"]}
    />
  );

  expect(screen.getByRole("button", { name: /Descartar/i })).toBeDisabled();
  expect(screen.getByRole("button", { name: /Robar/i })).toBeDisabled(); 
  expect(screen.getByRole("button", { name: /Finalizar Turno/i })).toBeEnabled();
});
