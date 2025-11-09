import React from "react";
import PropTypes from "prop-types";

/**
 * Modal para seleccionar el jugador destino al que añadir el secreto oculto
 * para el efecto de "And then there was one more..."
 */
export default function PlayerSelectionModal({
  show,
  playersList, // Lista de todos los jugadores en la partida
  currentPlayerId, // ID del jugador actual para destacarlo
  selectedSecret, // El secreto que se va a ocultar (para mostrar contexto)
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
          maxWidth: "600px",
          width: "90%",
          maxHeight: "80vh",
          overflow: "auto",
          boxShadow: "0 10px 40px rgba(0, 0, 0, 0.5)",
          border: "2px solid rgba(255, 255, 255, 0.1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          style={{
            margin: "0 0 10px 0",
            color: "#ecf0f1",
            fontSize: "24px",
            textAlign: "center",
          }}
        >
          👤 Elige el jugador destino
        </h2>

        {selectedSecret && (
          <div
            style={{
              background: "rgba(46, 204, 113, 0.2)",
              padding: "12px",
              borderRadius: "8px",
              marginBottom: "20px",
              border: "1px solid rgba(46, 204, 113, 0.3)",
            }}
          >
            <div
              style={{
                color: "#2ecc71",
                fontSize: "12px",
                fontWeight: "bold",
                marginBottom: "4px",
              }}
            >
              SECRETO SELECCIONADO:
            </div>
            <div
              style={{ color: "#ecf0f1", fontSize: "16px", fontWeight: "600" }}
            >
              🔍 {selectedSecret.secretCard}
            </div>
            <div
              style={{ color: "#95a5a6", fontSize: "12px", marginTop: "4px" }}
            >
              De: {selectedSecret.playerName}
            </div>
          </div>
        )}

        <p
          style={{
            color: "#bdc3c7",
            textAlign: "center",
            marginBottom: "24px",
            fontSize: "14px",
          }}
        >
          Este secreto se añadirá{" "}
          <strong style={{ color: "#f39c12" }}>oculto</strong> a los secretos
          del jugador seleccionado
        </p>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            marginBottom: "20px",
          }}
        >
          {(playersList || []).map((player) => {
            const isCurrentPlayer =
              String(player.id) === String(currentPlayerId);
            const isInSocialDisgrace =
              player.is_in_social_disgrace || player.in_social_disgrace;

            return (
              <div
                key={player.id}
                onClick={() => onSelectPlayer(player)}
                style={{
                  background: isCurrentPlayer
                    ? "rgba(52, 152, 219, 0.3)"
                    : "rgba(52, 73, 94, 0.8)",
                  padding: "16px",
                  borderRadius: "12px",
                  border: isCurrentPlayer
                    ? "2px solid #3498db"
                    : "2px solid rgba(255, 255, 255, 0.1)",
                  cursor: "pointer",
                  transition: "all 0.2s ease",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
                onMouseEnter={(e) => {
                  if (!isCurrentPlayer) {
                    e.currentTarget.style.background =
                      "rgba(52, 152, 219, 0.3)";
                    e.currentTarget.style.borderColor = "#3498db";
                  }
                  e.currentTarget.style.transform = "translateY(-2px)";
                }}
                onMouseLeave={(e) => {
                  if (!isCurrentPlayer) {
                    e.currentTarget.style.background = "rgba(52, 73, 94, 0.8)";
                    e.currentTarget.style.borderColor =
                      "rgba(255, 255, 255, 0.1)";
                  }
                  e.currentTarget.style.transform = "translateY(0)";
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "8px",
                  }}
                >
                  <span
                    style={{
                      color: "#ecf0f1",
                      fontWeight: "bold",
                      fontSize: "18px",
                    }}
                  >
                    {isInSocialDisgrace && "🥲 "}
                    {player.name || `Jugador ${player.id}`}
                    {isCurrentPlayer && " (Tú)"}
                  </span>

                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      alignItems: "center",
                    }}
                  >
                    {isInSocialDisgrace && (
                      <span
                        style={{
                          background: "rgba(231, 76, 60, 0.3)",
                          color: "#e74c3c",
                          padding: "4px 10px",
                          borderRadius: "20px",
                          fontSize: "11px",
                          fontWeight: "bold",
                        }}
                      >
                        DESGRACIA
                      </span>
                    )}
                    {isCurrentPlayer && (
                      <span
                        style={{
                          background: "rgba(52, 152, 219, 0.4)",
                          color: "#3498db",
                          padding: "4px 10px",
                          borderRadius: "20px",
                          fontSize: "11px",
                          fontWeight: "bold",
                        }}
                      >
                        YO
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ color: "#95a5a6", fontSize: "13px" }}>
                  Secretos:{" "}
                  {Array.isArray(player.secrets) ? player.secrets.length : 0}
                  {" | "}
                  Revelados:{" "}
                  {Array.isArray(
                    player.revealed_secret_indexes?.[String(player.id)]
                  )
                    ? player.revealed_secret_indexes[String(player.id)].length
                    : 0}
                </div>
              </div>
            );
          })}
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

PlayerSelectionModal.propTypes = {
  show: PropTypes.bool.isRequired,
  playersList: PropTypes.array,
  currentPlayerId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  selectedSecret: PropTypes.shape({
    playerId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    playerName: PropTypes.string,
    secretCard: PropTypes.string,
    index: PropTypes.number,
  }),
  onSelectPlayer: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};
