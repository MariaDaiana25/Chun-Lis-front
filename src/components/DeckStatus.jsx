import { useEffect, useState } from "react";

/**
 * DeckStatus
 * - Lee y muestra el contador de cartas restantes del mazo para un gameId.
 * - Reacciona a eventos globales window "deck:update" para refrescar el número.
 *
 * Props:
 *  - gameId: string (obligatorio)
 *  - onFinished?: fn() (opcional) callback cuando el mazo llega a 0.
 */
export default function DeckStatus({ gameId, onFinished }) {
  const [remaining, setRemaining] = useState(readRemaining(gameId));

  // Lee de localStorage
  function readRemaining(id) {
    const raw = localStorage.getItem(`deck_remaining_${id}`);
    if (raw == null) return null;             
    const n = Number(raw);
    return Number.isFinite(n) ? n : null; 

  }

  useEffect(() => {
    const handler = (e) => {
      const { gameId: evGameId, remaining: evRemaining } = e.detail || {};
      if (!evGameId || String(evGameId) !== String(gameId)) return;
      const n = Number(evRemaining);
      setRemaining(Number.isFinite(n) ? n : null);

      if (Number.isFinite(n) && n <= 0 && typeof onFinished === "function") {
        onFinished();
      }
    };

    // Al montar, refresco estado desde localStorage
    setRemaining(readRemaining(gameId));

    // Suscribo al evento global
    window.addEventListener("deck:update", handler);

    return () => {
      window.removeEventListener("deck:update", handler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);

  const ended = Number.isFinite(remaining) && remaining <= 0;

  return (
    <div style={wrapStyle}>
      <div style={chipStyle} aria-live="polite">
        {ended ? "Partida terminada" : renderCount(remaining)}
      </div>
    </div>
  );
}

function renderCount(remaining) {
  if (!Number.isFinite(remaining)) return "Mazo: —";
  return `Mazo: ${remaining}`;
}

// ==== estilos mínimos inline (podés llevarlos a CSS si querés) ====
const wrapStyle = {
  position: "absolute",
  left: 12,
  top: 12,
  zIndex: 20,
};

const chipStyle = {
  padding: "8px 12px",
  borderRadius: 12,
  background: "rgba(0,0,0,0.6)",
  color: "white",
  fontWeight: 600,
  fontSize: 14,
  backdropFilter: "blur(2px)",
};
