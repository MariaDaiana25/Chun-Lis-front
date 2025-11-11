import React, { useState, useEffect } from "react";
import Card from "./Card.jsx";

const DECK_W = 120;
const DECK_H = 170;

export default function TableCenter({
  remainingDeck,
  gameId,
  playerId,
  discardAmount = 3, // default n
  discardVersion = 0,
}) {
  const [showDiscard, setShowDiscard] = useState(false);
  const [lastDiscardedId, setLastDiscardedId] = useState(null);
  const ended = Number.isFinite(remainingDeck) && remainingDeck <= 0;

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
        //border: "2px solid rgba(2, 9, 200, 1)",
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
        <div
          style={{ cursor: "pointer" }} // <-- CAMBIO: cursor
          onClick={() => setShowDiscard(true)} // <-- CAMBIO: onClick
        >
          <Card label={lastDiscardedId || "DESCARTE"} w={DECK_W} h={DECK_H} />
        </div>

        {/* CAMBIO: Renderizado condicional del modal */}
        {showDiscard && (
          <DiscardModal
            gameId={gameId}
            playerId={playerId}
            n={discardAmount}
            onClose={() => setShowDiscard(false)} // <-- CAMBIO: prop onClose
          />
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
  }, [gameId, playerId, n]); // <-- CAMBIO: Dependencias correctas

  return (
    <div
      style={{
        cursor: "pointer",
        position: "fixed",
        width: "400px",
        height: "300px",
        background: "rgba(0,0,0,0.4)",
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 16,
      }}
      // Cierra el modal si se hace clic en el fondo (opcional pero útil)
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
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
          cursor: "default", // Evita que el clic en el modal lo cierre
        }}
        onClick={(e) => e.stopPropagation()} // Evita que el clic se propague al fondo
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