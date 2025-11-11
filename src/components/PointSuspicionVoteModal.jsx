import React from "react";
import PropTypes from "prop-types";

export default function PointSuspicionVoteModal({
  show,
  title,
  message,
  players,
  onVote,
  onCancel,
  waitingMessage,
  votingProgress,
}) {
  if (!show) return null;

  return (
    <div
      className="modal-overlay"
      style={{ position: "absolute", inset: 0, zIndex: 300 }}
      onClick={() => onCancel && onCancel()}
    >
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 520,
          maxWidth: "92%",
          background: "#111",
          color: "#fff",
          borderRadius: 10,
          padding: 18,
          boxShadow: "0 8px 30px rgba(0,0,0,0.6)",
        }}
      >
        <h3 style={{ marginTop: 0 }}>{title || "Votar"}</h3>
        {message && <p style={{ opacity: 0.9 }}>{message}</p>}

        {/* Mostrar progreso siempre que exista (no oculta las opciones) */}
        {votingProgress && (
          <div style={{ marginTop: 8, color: "#ccc", fontSize: 13 }}>
            Votos: {votingProgress.received}/{votingProgress.total}
          </div>
        )}

        {waitingMessage ? (
          <div style={{ marginTop: 12, color: "#ddd" }}>{waitingMessage}</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
            {Array.isArray(players) && players.length > 0 ? (
              players.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onVote && onVote(p.id)}
                  style={{
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid #444",
                    background: "#222",
                    color: "#fff",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  {p.name || p.player_name || `Jugador ${p.id}`}
                </button>
              ))
            ) : (
              <div style={{ color: "#bbb" }}>No hay jugadores disponibles</div>
            )}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
          {onCancel && (
            <button
              onClick={() => onCancel()}
              style={{ padding: "8px 12px", borderRadius: 8, background: "#333", color: "#fff", border: "none" }}
            >
              Cancelar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

PointSuspicionVoteModal.propTypes = {
  show: PropTypes.bool,
  title: PropTypes.string,
  message: PropTypes.string,
  players: PropTypes.array,
  onVote: PropTypes.func,
  onCancel: PropTypes.func,
  waitingMessage: PropTypes.string,
  votingProgress: PropTypes.shape({ received: PropTypes.number, total: PropTypes.number }),
};
