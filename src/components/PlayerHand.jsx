import React from "react";
import Card from "./Card.jsx";

/**
 * HUD inferior: muestra mano, secretos y controles.
 * Recibe todo por props para no tocar la lógica de Mesa.jsx
 */
export default function PlayerHand({
  hand = [],               // [{id,t}]
  selectedIds = [],        // [id]
  onToggle = () => {},
  secrets = ["S1", "S2", "S3"],
  onDescartar = () => {},
  onReponer = () => {},
  needToFull = 0,          // cuántas faltan para llegar a 6
  disableDiscard = false,  // ej: !gameId || !Number.isFinite(playerId)
  loading = false,
  errorText = "",
}) {
  return (
    <div className="hud-bottom hud-tight">
      <div style={{ minHeight: 18, color: "#f0eade" }}>
        {loading ? "Cargando..." : errorText}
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
          />
        ))}
      </div>

      <div className="secrets">
        {secrets.map((s, i) => (
          <Card key={i} label={s} w={64} h={94} />
        ))}
      </div>

      <div className="controls">
        <button
          disabled={!selectedIds.length || disableDiscard}
          onClick={onDescartar}
        >
          Descartar ({selectedIds.length})
        </button>
        <button onClick={onReponer} disabled={needToFull === 0}>
          Reponer {needToFull ? `(+${needToFull})` : ""}
        </button>
        <button>Pasar turno</button>
      </div>
    </div>
  );
}
