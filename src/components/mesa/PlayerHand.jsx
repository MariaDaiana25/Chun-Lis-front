import React from "react";
import Card from "../Card.jsx";
import secretBack from "../../assets/cards/06-secret_back.png";
import secretMurderer from "../../assets/cards/03-secret_murderer.png";
import secretAccomplice from "../../assets/cards/04-secret_accomplice.png";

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
        {loading ? "Cargando..." : errorText || ""}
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
        {secrets.map((secret, i) => {
          let imgSrc = secretBack;
          if (secret === "You're the Murderer!!") imgSrc = secretMurderer;
          else if (secret === "You're the Accomplice!")
            imgSrc = secretAccomplice;
          // Si el jugador actual es el dueño, muestra el frente real, si no, siempre el back
          return (
            <img
              key={i}
              src={isMyTurn ? imgSrc : secretBack}
              alt={`Secreto ${i + 1}`}
              width={64}
              height={94}
              style={{
                margin: "0 4px",
                borderRadius: "8px",
                boxShadow: "0 2px 8px rgba(0,0,0,0.18)",
              }}
            />
          );
        })}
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
          title={
            !isMyTurn ? "No es tu turno" : "Descartar cartas seleccionadas"
          }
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
