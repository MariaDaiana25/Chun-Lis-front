import React, { useState } from "react";
import PropTypes from "prop-types";
import Card from "../Card.jsx";

/**
 * Modal para seleccionar qué secreto revelar cuando se recibe "Social Faux Pas"
 * mediante Card Trade o Dead Card Folly.
 */
export default function SocialFauxPasSecretSelector({
  show,
  mySecrets,
  revealedIndexes,
  onSelectSecret,
  onCancel,
  fromPlayerName,
  source,
}) {
  const [selectedIndex, setSelectedIndex] = useState(null);

  if (!show) return null;

  // Filtrar secretos que aún no están revelados
  const availableSecrets = mySecrets
    .map((secret, index) => ({ secret, index }))
    .filter(({ index }) => !revealedIndexes.includes(index));

  const handleConfirm = () => {
    if (selectedIndex !== null) {
      onSelectSecret(selectedIndex);
      setSelectedIndex(null);
    }
  };

  const handleCancel = () => {
    setSelectedIndex(null);
    onCancel();
  };

  return (
    <div
      className="modal-overlay"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0, 0, 0, 0.8)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 3000,
      }}
      onClick={handleCancel}
    >
      <div
        className="modal-content"
        style={{
          background: "linear-gradient(135deg, #8b0000 0%, #c0392b 100%)",
          padding: "30px",
          borderRadius: "16px",
          maxWidth: "600px",
          width: "90%",
          boxShadow: "0 10px 40px rgba(0, 0, 0, 0.7)",
          border: "3px solid rgba(255, 255, 255, 0.2)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          style={{
            color: "#fff",
            textAlign: "center",
            marginBottom: "10px",
            fontSize: "24px",
            fontWeight: "bold",
          }}
        >
          ⚠️ Social Faux Pas Recibida
        </h2>

        <div
          style={{
            color: "#fff",
            textAlign: "center",
            marginBottom: "20px",
            fontSize: "16px",
            lineHeight: "1.5",
          }}
        >
          <p style={{ marginBottom: "10px" }}>
            <strong>{fromPlayerName}</strong> te envió una carta{" "}
            <span style={{ color: "#ffd700", fontWeight: "bold" }}>
              "Social Faux Pas"
            </span>{" "}
            mediante <strong>{source}</strong>.
          </p>
          <p style={{ color: "#ffcccc", fontStyle: "italic" }}>
            Debes revelar uno de tus secretos ocultos.
          </p>
        </div>

        {availableSecrets.length === 0 ? (
          <div
            style={{
              color: "#fff",
              textAlign: "center",
              padding: "20px",
              background: "rgba(0, 0, 0, 0.3)",
              borderRadius: "8px",
            }}
          >
            No tienes secretos ocultos para revelar.
          </div>
        ) : (
          <>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "15px",
                justifyContent: "center",
                marginBottom: "20px",
                padding: "15px",
                background: "rgba(0, 0, 0, 0.3)",
                borderRadius: "8px",
              }}
            >
              {availableSecrets.map(({ secret, index }) => (
                <div
                  key={index}
                  onClick={() => setSelectedIndex(index)}
                  style={{
                    cursor: "pointer",
                    transition: "transform 0.2s",
                    transform:
                      selectedIndex === index ? "scale(1.05)" : "scale(1)",
                  }}
                >
                  <Card
                    label={secret}
                    w={100}
                    h={140}
                    active={selectedIndex === index}
                  />
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                gap: "12px",
                justifyContent: "center",
              }}
            >
              <button
                onClick={handleCancel}
                style={{
                  padding: "12px 24px",
                  background: "#555",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  fontSize: "16px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  transition: "background 0.2s",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = "#777")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = "#555")
                }
              >
                Cancelar
              </button>

              <button
                onClick={handleConfirm}
                disabled={selectedIndex === null}
                style={{
                  padding: "12px 24px",
                  background: selectedIndex !== null ? "#c0392b" : "#666",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  fontSize: "16px",
                  fontWeight: "bold",
                  cursor: selectedIndex !== null ? "pointer" : "not-allowed",
                  opacity: selectedIndex !== null ? 1 : 0.6,
                  transition: "background 0.2s",
                  boxShadow:
                    selectedIndex !== null
                      ? "0 0 15px rgba(192, 57, 43, 0.8)"
                      : "none",
                }}
                onMouseEnter={(e) => {
                  if (selectedIndex !== null) {
                    e.currentTarget.style.background = "#e74c3c";
                  }
                }}
                onMouseLeave={(e) => {
                  if (selectedIndex !== null) {
                    e.currentTarget.style.background = "#c0392b";
                  }
                }}
              >
                Revelar Secreto
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

SocialFauxPasSecretSelector.propTypes = {
  show: PropTypes.bool.isRequired,
  mySecrets: PropTypes.array.isRequired,
  revealedIndexes: PropTypes.array.isRequired,
  onSelectSecret: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  fromPlayerName: PropTypes.string,
  source: PropTypes.string,
};

SocialFauxPasSecretSelector.defaultProps = {
  fromPlayerName: "Un jugador",
  source: "Card Trade",
};
