import React from "react";
import Card from "../Card.jsx";

export default function PlayerHand({
  hand = [],
  selectedIds = [],
  onToggle = () => {},
  secrets = ["S1", "S2", "S3"],

  onDescartar = () => {},
  onReponer = () => {},
  onPassAction = () => {},
  onEndTurn = () => {},
  onJugarSet = () => {},

  needToFull = 0,
  disableDraw = false,
  disablePass = false,
  disableDiscard = false,
  disableEndTurn = false,
  disanleJugarSet = false,
  loading = false,
  errorText = "",
  isMyTurn = true,
}) {
  return (
    <div className="hud-bottom hud-tight">
      <div style={{ minHeight: 18, color: "#f0eade" }}>
        {loading ? "Cargando..." : (errorText || "")}
      </div>

      <div className="hand my-hand" style={{ transform: "scale(0.86)" }}>
        {hand.map((c) => (
          <Card
            key={c.id}
            label={c.t}
            w={84}
            h={120}
            active={selectedIds.includes(c.id)}
            onClick={() => onToggle(c.id)}
            type={c.type} // ← nuevo prop
            characterData={c.characterData} // ← nuevo prop
          />
        ))}
      </div>

      <div className="secrets">
        {secrets.map((s, i) => (
          <Card key={i} label={s} w={64} h={94} />
        ))}
      </div>

      <div className="controls" style={{ gap: 8 }}>
        <button
          onClick={onReponer}
          disabled={disableDraw}
          title="Robar carta (acción principal)"
        >
          Robar {needToFull > 0 ? `(+${needToFull})` : ""}
        </button>

        <button
          onClick={onPassAction}
          disabled={disablePass}
          title="Pasar acción principal (luego debes descartar)"
        >
          Pasar acción
        </button>

        <button
          onClick={onDescartar}
          disabled={disableDiscard || selectedIds.length === 0 || !isMyTurn}
          title={!isMyTurn ? "No es tu turno" : "Descartar cartas seleccionadas"}
        >
          Descartar {selectedIds.length ? `(${selectedIds.length})` : ""}
        </button>

        <button
          onClick={onEndTurn}
          disabled={disableEndTurn}
          title="Finalizar tu turno"
        >
          Finalizar Turno
        </button>

        <button
          onClick={onJugarSet}
          disabled={disanleJugarSet || !isMyTurn || selectedIds.length == 0}
          title="Jugar un set de cartas de detective"
        >
          Jugar Set
        </button>
      </div>
    </div>
  );
}
