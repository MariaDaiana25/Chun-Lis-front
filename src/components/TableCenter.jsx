import React, { useState, useEffect } from "react";
import Card from "./Card.jsx";

const DECK_W = 120;
const DECK_H = 170;

export default function TableCenter({
  remainingDeck,
  mesaSets = [],
  onOpenSets,
  gameId,
  playerId,
  discardAmount = 3, // default n
  discardVersion = 0,
}) {
  const [showDiscard, setShowDiscard] = useState(false);
  const [lastDiscardedId, setLastDiscardedId] = useState(null);
  const ended = Number.isFinite(remainingDeck) && remainingDeck <= 0;

function normalizeLabel(label) {
  if (!label) return "?";
  return label
    .replace(/_/g, " ") // reemplaza guiones bajos por espacios
    .replace(/\b\w/g, (c) => c.toUpperCase()) // capitaliza cada palabra
    .trim();
}

  const normalizedMesaSets = mesaSets.map((set) => ({
    ...set,
    playerName: set.player_name || set.playerName || `Jugador ${set.playerId}`,
    cards: (set.cards || []).map((c) => ({
      id: c.id,
      label: normalizeLabel(c.label || c.name || c.t || c.id || "?"),
    })),
  }));

  // Fetch last discarded card ID
  useEffect(() => {
    const baseUrl =
      import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
    const url = `${baseUrl}/game/${gameId}/discard?player_id=${playerId}&n_last=1`;
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        if (
          Array.isArray(data.last_discarded_cards_id) &&
          data.last_discarded_cards_id.length > 0
        ) {
          setLastDiscardedId(data.last_discarded_cards_id[0]);
        } else {
          setLastDiscardedId(null);
        }
      })
      .catch(() => setLastDiscardedId(null));
  }, [gameId, playerId, discardVersion]);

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

      {/* Carta de DESCARTE (clickeable, muestra última carta) */}
      <div>
        <div style={{ cursor: "pointer" }} onClick={() => setShowDiscard(true)}>
          <Card label={lastDiscardedId || "DESCARTE"} w={DECK_W} h={DECK_H} />
        </div>
        {showDiscard && (
          <DiscardModal
            gameId={gameId}
            playerId={playerId}
            n={discardAmount}
            onClose={() => setShowDiscard(false)}
          />
        )}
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
          gridColumn: "span 2", // ocupa dos columnas para quedar debajo
        }}
        title="Ver sets jugados"
        onClick={() => onOpenSets && onOpenSets()}
      >
        {normalizedMesaSets.length > 0 ? (
          normalizedMesaSets.map((set, i) => (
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
                    label={c.label}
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

function DiscardModal({ gameId, playerId, n, onClose }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cards, setCards] = useState([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const baseUrl =
      import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
    const url = `${baseUrl}/game/${gameId}/discard?player_id=${playerId}&n_last=${n}`;
    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data?.detail) {
          setError("No se puede cargar el descarte.");
          setCards([]);
        } else if (Array.isArray(data.last_discarded_cards_id)) {
          // El backend devuelve solo los IDs de las cartas descartadas
          setCards(data.last_discarded_cards_id.map((id) => ({ id })));
        } else {
          setCards([]);
        }
      })
      .catch(() => {
        if (active) {
          setError("No se puede cargar el descarte.");
          setCards([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [gameId]);

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "400px",
        height: "300px",
        background: "rgba(0,0,0,0.4)",
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 16,
      }}
    >
      <div
        style={{
          background: "#fff",
          borderRadius: 16,
          boxShadow: "0 2px 12px #0002",
          padding: 24,
          minWidth: 320,
          maxWidth: 400,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontWeight: 700, fontSize: 18 }}>
            Cartas descartadas
          </span>
          <button
            onClick={onClose}
            style={{
              fontSize: 22,
              background: "none",
              border: "none",
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>
        <div style={{ marginTop: 16 }}>
          {loading ? (
            <div style={{ opacity: 0.7 }}>Cargando...</div>
          ) : error ? (
            <div style={{ color: "#c00", fontWeight: 600 }}>{error}</div>
          ) : cards.length === 0 ? (
            <div style={{ opacity: 0.7 }}>No hay cartas descartadas aún.</div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {cards.map((c, i) => (
                <Card key={c.id || i} label={c.id} w={70} h={100} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
