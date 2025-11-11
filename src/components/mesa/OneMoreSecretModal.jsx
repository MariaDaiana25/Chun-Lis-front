import React from "react";
import PropTypes from "prop-types";

/**
 * Modal para seleccionar un secreto revelado de cualquier jugador
 * para el efecto de "And then there was one more..."
 */
export default function OneMoreSecretModal({
  show,
  allPlayersSecrets, // { "playerId": { secrets: [...], revealedIndexes: [...] } }
  playersList, // Lista de jugadores para obtener nombres
  onSelectSecret,
  onCancel,
}) {
  console.log("🔍 OneMoreSecretModal render:", {
    show,
    allPlayersSecrets,
    playersList,
  });

  if (!show) return null;

  // Construir lista de secretos revelados con info del jugador
  const revealedSecrets = [];

  Object.entries(allPlayersSecrets || {}).forEach(([playerId, data]) => {
    const player = playersList.find((p) => String(p.id) === String(playerId));
    const playerName = player?.name || `Jugador ${playerId}`;

    (data.revealedIndexes || []).forEach((index) => {
      const secretCard = data.secrets?.[index];
      if (secretCard) {
        revealedSecrets.push({
          playerId,
          playerName,
          secretCard,
          index,
        });
      }
    });
  });

  console.log("🔍 Secretos revelados encontrados:", revealedSecrets);

  if (revealedSecrets.length === 0) {
    // Debug: mostrar estructura recibida
    const debugInfo = Object.entries(allPlayersSecrets || {}).map(
      ([pid, data]) => ({
        playerId: pid,
        hasSecrets: !!data?.secrets,
        secretsLength: data?.secrets?.length || 0,
        hasRevealedIndexes: !!data?.revealedIndexes,
        revealedIndexes: data?.revealedIndexes || [],
        secretsPreview: data?.secrets?.slice(0, 2),
      })
    );
    console.log("🐛 DEBUG - Estructura de allPlayersSecrets:", debugInfo);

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
          <h2
            style={{
              margin: "0 0 20px 0",
              color: "#ecf0f1",
              fontSize: "24px",
              textAlign: "center",
            }}
          >
            No hay secretos revelados
          </h2>
          <p
            style={{
              color: "#bdc3c7",
              textAlign: "center",
              marginBottom: "20px",
            }}
          >
            No hay ningún secreto revelado en el juego actualmente.
          </p>
          <details
            style={{ color: "#95a5a6", fontSize: "12px", marginBottom: "20px" }}
          >
            <summary style={{ cursor: "pointer", marginBottom: "10px" }}>
              Ver debug info
            </summary>
            <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {JSON.stringify(debugInfo, null, 2)}
            </pre>
          </details>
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
            }}
          >
            Cancelar
          </button>
        </div>
      </div>
    );
  }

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
          🎴 And then there was one more...
        </h2>
        <p
          style={{
            color: "#bdc3c7",
            textAlign: "center",
            marginBottom: "24px",
            fontSize: "14px",
          }}
        >
          Selecciona un secreto revelado para asignarlo (oculto) a otro jugador
        </p>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            marginBottom: "20px",
          }}
        >
          {revealedSecrets.map((item, idx) => (
            <div
              key={`${item.playerId}-${item.index}-${idx}`}
              onClick={() => onSelectSecret(item)}
              style={{
                background: "rgba(52, 73, 94, 0.8)",
                padding: "16px",
                borderRadius: "12px",
                border: "2px solid rgba(255, 255, 255, 0.1)",
                cursor: "pointer",
                transition: "all 0.2s ease",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(52, 152, 219, 0.3)";
                e.currentTarget.style.borderColor = "#3498db";
                e.currentTarget.style.transform = "translateY(-2px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(52, 73, 94, 0.8)";
                e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.1)";
                e.currentTarget.style.transform = "translateY(0)";
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    color: "#3498db",
                    fontWeight: "bold",
                    fontSize: "16px",
                  }}
                >
                  {item.playerName}
                </span>
                <span
                  style={{
                    background: "rgba(231, 76, 60, 0.3)",
                    color: "#e74c3c",
                    padding: "4px 12px",
                    borderRadius: "20px",
                    fontSize: "12px",
                    fontWeight: "bold",
                  }}
                >
                  REVELADO
                </span>
              </div>
              <div
                style={{
                  color: "#ecf0f1",
                  fontSize: "18px",
                  fontWeight: "600",
                  padding: "8px 0",
                }}
              >
                🔍 {item.secretCard}
              </div>
            </div>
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

OneMoreSecretModal.propTypes = {
  show: PropTypes.bool.isRequired,
  allPlayersSecrets: PropTypes.object,
  playersList: PropTypes.array,
  onSelectSecret: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};
