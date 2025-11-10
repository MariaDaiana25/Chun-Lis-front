import React from "react";
import PropTypes from "prop-types";

export default function CardsOffTheTableModal({
  show,
  playersList,
  currentPlayerId,
  onSelectPlayer,
  onCancel,
}) {
  if (!show) return null;

  return (
    <div
      className="modal-overlay"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0, 0, 0, 0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 2000,
      }}
      onClick={onCancel}
    >
      <div
        className="modal-content"
        style={{
          background: "linear-gradient(135deg, #2c3e50 0%, #34495e 100%)",
          padding: "30px",
          borderRadius: "16px",
          maxWidth: "500px",
          width: "90%",
          boxShadow: "0 10px 40px rgba(0, 0, 0, 0.5)",
          border: "2px solid rgba(255, 255, 255, 0.1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 style={{ color: "#ff9800", textAlign: "center", marginBottom: 12 }}>
          Cards off the table
        </h2>
        <div style={{ color: "#fff", textAlign: "center", marginBottom: 16 }}>
          <div style={{ fontStyle: "italic", marginBottom: 6 }}>
            "Their plans are discovered!"
          </div>
          <div style={{ marginBottom: 6 }}>
            <b>Regla:</b> Elige un jugador, quien debe descartar todas las cartas <b>'Not so fast...'</b> de su mano.
          </div>
          <div style={{ color: "#b71c1c" }}>
            La acción no puede ser cancelada por un 'Not so fast...'.
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "20px" }}>
          {(playersList || []).map((player) => (
            <button
              key={player.id}
              style={{
                display: "block",
                width: "100%",
                padding: "12px 0",
                background: player.id === currentPlayerId ? "#607d8b" : "#263238",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                fontWeight: 600,
                fontSize: 16,
                cursor: "pointer",
                transition: "background 0.2s",
              }}
              onClick={() => onSelectPlayer(player.id)}
            >
              {player.name || player.username || `Jugador ${player.id}`}
            </button>
          ))}
        </div>
        <button
          onClick={onCancel}
          style={{
            width: "100%",
            padding: "12px",
            background: "#e74c3c",
            color: "white",
            border: "none",
            borderRadius: "8px",
            fontSize: "16px",
            fontWeight: "bold",
            cursor: "pointer",
            transition: "background 0.2s ease",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "#c0392b")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "#e74c3c")}
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

CardsOffTheTableModal.propTypes = {
  show: PropTypes.bool.isRequired,
  playersList: PropTypes.array,
  currentPlayerId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onSelectPlayer: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};
