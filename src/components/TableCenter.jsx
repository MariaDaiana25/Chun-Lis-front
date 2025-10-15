import React from "react";
import Card from "./Card.jsx";
import { cardImages } from "../assets/cards/cardImages.js";

const DECK_W = 120;
const DECK_H = 170;

export default function TableCenter({ remainingDeck, mesaSets = [], onOpenSets }) {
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
        justifyContent: "center",
      }}
    >
      {/* Carta del MAZO con badge */}
      <div style={{ position: "relative" }}>
        <Card label="card_back" w={DECK_W} h={DECK_H} />
        <DeckBadge value={remainingDeck} ended={ended} />
      </div>

      {/* Zona del mazo y descarte */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "auto auto",
          gap: "24px",
          alignItems: "center",
        }}
      ></div>

      {/* Carta de DESCARTE (sin contador) */}
      <div>
        <Card label="DESCARTE" w={DECK_W} h={DECK_H} />
      </div>

      {/* Recuadro de sets jugados */}
      <div
        className="mesa-cards"
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "flex-start",
          alignContent: "flex-start",
          gap: "8px",
          width: "260px",
          minHeight: "180px",
          background: "rgba(0,0,0,0.1)",
          borderRadius: "12px",
          padding: "8px",
          cursor: "pointer",
        }}
        title="Ver sets jugados"
        onClick={() => onOpenSets && onOpenSets()}
      >
        {mesaSets.length > 0 ? (
          mesaSets.map((set, i) => (
            <div
              key={`set-${i}-${set.playerId}`}
              style={{
                background: "rgba(255,255,255,0.1)",
                borderRadius: "8px",
                padding: "6px",
                marginBottom: "8px",
              }}
            >
              <div style={{ fontWeight: "bold", marginBottom: "4px" }}>
                {set.playerName || `Jugador ${set.playerId}`}
              </div>
              <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                {set.cards.map((c) => (
                  <Card
                    key={c.id}
                    label={c.t || c.label || "?"}
                    w={70}
                    h={100}
                  />
                ))}
              </div>
            </div>
          ))
        ) : (
          <div style={{ opacity: 0.5, fontStyle: "italic" }}>
            No hay sets jugados
          </div>
        )}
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
