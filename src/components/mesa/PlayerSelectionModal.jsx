import React from "react";
import PropTypes from "prop-types";

/**
 * Modal genérico para seleccionar un jugador de una lista.
 * Usado para:
 * - Votar por un sospechoso ("Point your Suspicions")
 * - Elegir un jugador para "And then there was one more..."
 */
export default function PlayerSelectionModal({
  show,
  title, // Prop nueva para el título
  message, // Prop nueva para el mensaje/contexto
  players, // Prop renombrada (antes playersList)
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
      // Si no hay onCancel, no permitimos cerrar al hacer clic fuera
      onClick={onCancel ? onCancel : () => {}}
    >
      <div
        className="modal-content"
        style={{
          background: "linear-gradient(135deg, #2c3e50 0%, #34495e 100%)",
          padding: "30px",
          borderRadius: "16px",
          maxWidth: "600px",
          width: "90%",
          maxHeight: "80vh",
          overflow: "auto",
          boxShadow: "0 10px 40px rgba(0, 0, 0, 0.5)",
        }}
        onClick={(e) => e.stopPropagation()} // Evitar cierre
      >
        {/* Título dinámico */}
        <h3
          style={{
            marginTop: 0,
            marginBottom: "15px",
            color: "#ecf0f1",
            fontSize: "24px",
            textAlign: "center",
            borderBottom: "2px solid #566573",
            paddingBottom: "10px",
          }}
        >
          {title}
        </h3>

        {/* Mensaje/Contexto dinámico */}
        {message && (
          <p
            style={{
              color: "#bdc3c7",
              fontSize: "16px",
              textAlign: "center",
              lineHeight: 1.5,
              marginBottom: "25px",
            }}
          >
            {message}
          </p>
        )}

        {/* Lista de Jugadores */}
        <div
          className="player-list"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
            gap: "15px",
            marginBottom: "30px",
          }}
        >
          {/* Quitamos el filtro: el componente 'Mesa.jsx'
            es ahora responsable de pasar la lista ya filtrada.
          */}
          {players.map((player) => {
            if (!player) return null; // Control de seguridad
            
            return (
              <div
                key={player.id}
                className="player-card"
                style={{
                  background: "#4a637c",
                  padding: "15px",
                  borderRadius: "10px",
                  textAlign: "center",
                  cursor: "pointer",
                  border: "2px solid transparent",
                  transition: "all 0.2s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "scale(1.05)";
                  e.currentTarget.style.borderColor = "#3498db";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "scale(1)";
                  e.currentTarget.style.borderColor = "transparent";
                }}
                onClick={() => onSelectPlayer(player)}
              >
                <div
                  style={{
                    fontSize: "18px",
                    fontWeight: "bold",
                    color: "#ffffff",
                    marginBottom: "8px",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {player.name}
                </div>
                <div style={{ fontSize: "14px", color: "#bdc3c7" }}>
                  Cartas: {player.hand_size ?? player.handSize ?? 0}
                  {/* ... (puedes agregar más info si la tienes) ... */}
                </div>
              </div>
            );
          })}
        </div>

        {/* Botón de Cancelar (Opcional) */}
        {onCancel && (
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
        )}
      </div>
    </div>
  );
}

PlayerSelectionModal.propTypes = {
  show: PropTypes.bool.isRequired,
  title: PropTypes.string.isRequired, // Es requerido
  message: PropTypes.string, // Es opcional
  players: PropTypes.array, // Renombrada de playersList
  onSelectPlayer: PropTypes.func.isRequired,
  onCancel: PropTypes.func, // Ya no es requerido
};