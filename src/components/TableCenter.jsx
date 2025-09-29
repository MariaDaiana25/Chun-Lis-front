// src/components/TableCenter.jsx
import React from "react";
import Card from "./Card.jsx";

const DECK_W = 120;
const DECK_H = 170;

export default function TableCenter({ remainingDeck }) {
  const ended = Number.isFinite(remainingDeck) && remainingDeck <= 0;

  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: "translate(-50%, -50%)",
        display: "grid",
        gridTemplateColumns: "auto auto",
        gap: "24px",
        alignItems: "center",
      }}
    >
      {/* Carta del MAZO con badge */}
      <div style={{ position: "relative" }}>
        <Card label="MAZO" w={DECK_W} h={DECK_H} />
        <DeckBadge value={remainingDeck} ended={ended} />
      </div>

      {/* Carta de DESCARTE (sin contador) */}
      <div>
        <Card label="DESCARTE" w={DECK_W} h={DECK_H} />
      </div>
    </div>
  );
}

function DeckBadge({ value, ended }) {
  const text = ended
    ? "Partida terminada"
    : Number.isFinite(value)
    ? `Quedan: ${value}`
    : "Quedan: —";

  return (
    <div
      style={{
        position: "absolute",
        top: -12,
        left: -12,
        padding: "6px 10px",
        borderRadius: 12,
        background: "rgba(0,0,0,0.66)",
        color: "white",
        fontWeight: 700,
        fontSize: 14,
        boxShadow: "0 2px 6px rgba(0,0,0,0.4)",
        pointerEvents: "none",
      }}
      aria-live="polite"
    >
      {text}
    </div>
  );
}
