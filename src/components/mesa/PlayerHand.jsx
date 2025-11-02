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
  showOwnSecrets = false, // <-- nuevo prop para mostrar secretos reales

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
  disableJugarSet = false, // corregido el typo
  loading = false,
  errorText = "",
  isMyTurn = true,

  // Props para selección de secretos propios
  onSecretSelect = null,
  selectedSecretIndex = null,
}) {
  // Función auxiliar para elegir imagen del secreto
  const pickSecretImg = (secret) => {
    if (secret === "You're the Murderer!!") return secretMurderer;
    if (secret === "You're the Accomplice!") return secretAccomplice;
    return secretBack;
  };

  return (
    <div
      className="hud-bottom hud-tight"
      //style={{ border: "2px solid rgba(238, 17, 231, 1)" }}
    >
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
            type={c.type}
            characterData={c.characterData}
          />
        ))}
      </div>

      <div className="secrets">
        {secrets.map((secret, i) => (
          <img
            key={i}
            src={showOwnSecrets ? pickSecretImg(secret) : secretBack}
            alt={`Secreto ${i + 1}`}
            width={64}
            height={94}
            style={{
              margin: "0 4px",
              borderRadius: "8px",
              boxShadow:
                selectedSecretIndex === i
                  ? "0 8px 16px rgba(0,0,0,0.35)"
                  : "0 2px 8px rgba(0,0,0,0.18)",
              cursor: onSecretSelect ? "pointer" : "default",
              transform:
                selectedSecretIndex === i
                  ? "translateY(-12px) scale(1.05)"
                  : "translateY(0) scale(1)",
              transition: "transform 120ms ease, box-shadow 120ms ease",
            }}
            onClick={() => {
              if (typeof onSecretSelect === "function") {
                onSecretSelect(i);
              }
            }}
          />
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
          onClick={onDescartar}
          disabled={disableDiscard || selectedIds.length === 0}
          title="Descartar cartas seleccionadas"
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
          disabled={disableJugarSet || selectedIds.length === 0}
          title="Jugar un set de cartas de detective"
        >
          Jugar Set
        </button>
      </div>
    </div>
  );
}
