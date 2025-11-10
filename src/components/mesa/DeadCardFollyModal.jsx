import React, { useState } from "react";
import Card from "../Card.jsx";
import { cardImages } from "../../assets/cards/cardImages.js";

/**
 * Modal para que un jugador seleccione una carta de su mano para Dead Card Folly
 * @param {Object} props
 * @param {Array} props.myHand - Cartas de la mano del jugador
 * @param {string} props.direction - Dirección a la que se pasará la carta ("left" o "right")
 * @param {Function} props.onConfirm - Callback cuando se confirma la selección (recibe el índice)
 * @param {Function} props.onCancel - Callback para cancelar
 */
export default function DeadCardFollyModal({ myHand, direction, onConfirm, onCancel }) {
  const [selectedIndex, setSelectedIndex] = useState(null);

  const handleConfirm = () => {
    if (selectedIndex !== null) {
      onConfirm(selectedIndex);
    }
  };

  const directionText = direction === "left" ? "⬅️ izquierda" : "➡️ derecha";
  const directionColor = direction === "left" ? "#667eea" : "#f5576c";

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0, 0, 0, 0.85)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 250,
        padding: "20px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        style={{
          background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)",
          color: "#fff",
          padding: "30px",
          borderRadius: "16px",
          border: "2px solid #0f3460",
          boxShadow: "0 8px 32px rgba(0, 0, 0, 0.5)",
          maxWidth: "800px",
          width: "100%",
          maxHeight: "90vh",
          overflowY: "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "25px" }}>
          <h2
            style={{
              fontSize: "28px",
              marginBottom: "10px",
              color: "#e94560",
              textShadow: "0 2px 4px rgba(0,0,0,0.3)",
            }}
          >
            💀 Dead Card Folly
          </h2>
          <p
            style={{
              fontSize: "18px",
              marginBottom: "10px",
              lineHeight: "1.5",
            }}
          >
            Selecciona una carta para pasar a la{" "}
            <strong style={{ color: directionColor, textTransform: "uppercase" }}>
              {directionText}
            </strong>
          </p>
          <p style={{ fontSize: "14px", color: "#aaa", fontStyle: "italic" }}>
            Esta carta será entregada cara abajo al jugador correspondiente
          </p>
        </div>

        {/* Cards Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
            gap: "15px",
            marginBottom: "25px",
          }}
        >
          {myHand.map((card, index) => {
            const isSelected = selectedIndex === index;
            const cardLabel = card.t || card.label || card.name || `Carta ${index + 1}`;
            const imgSrc = cardImages[cardLabel] || null;

            return (
              <div
                key={card.id || index}
                onClick={() => setSelectedIndex(index)}
                style={{
                  cursor: "pointer",
                  transform: isSelected ? "scale(1.05)" : "scale(1)",
                  transition: "transform 0.2s, box-shadow 0.2s",
                  border: isSelected ? `3px solid ${directionColor}` : "2px solid transparent",
                  borderRadius: "12px",
                  boxShadow: isSelected
                    ? `0 0 20px ${directionColor}`
                    : "0 2px 8px rgba(0,0,0,0.3)",
                  padding: "5px",
                  background: isSelected ? "rgba(102, 126, 234, 0.2)" : "rgba(255,255,255,0.05)",
                }}
              >
                {imgSrc ? (
                  <img
                    src={imgSrc}
                    alt={cardLabel}
                    style={{
                      width: "100%",
                      height: "auto",
                      borderRadius: "8px",
                      display: "block",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      background: "#333",
                      padding: "20px 10px",
                      borderRadius: "8px",
                      textAlign: "center",
                      minHeight: "120px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "14px",
                      fontWeight: "bold",
                    }}
                  >
                    {cardLabel}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div style={{ display: "flex", gap: "15px", justifyContent: "center" }}>
          <button
            onClick={handleConfirm}
            disabled={selectedIndex === null}
            style={{
              background:
                selectedIndex !== null
                  ? `linear-gradient(135deg, ${directionColor} 0%, ${
                      direction === "left" ? "#764ba2" : "#e94560"
                    } 100%)`
                  : "#555",
              color: "#fff",
              padding: "12px 30px",
              fontSize: "16px",
              border: "none",
              borderRadius: "8px",
              cursor: selectedIndex !== null ? "pointer" : "not-allowed",
              transition: "transform 0.2s, box-shadow 0.2s",
              fontWeight: "bold",
              opacity: selectedIndex !== null ? 1 : 0.5,
            }}
            onMouseOver={(e) => {
              if (selectedIndex !== null) {
                e.currentTarget.style.transform = "scale(1.05)";
                e.currentTarget.style.boxShadow = `0 4px 20px ${directionColor}80`;
              }
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.transform = "scale(1)";
              e.currentTarget.style.boxShadow = "none";
            }}
          >
            ✅ Confirmar
          </button>
          <button
            onClick={onCancel}
            style={{
              background: "#444",
              color: "#fff",
              padding: "12px 30px",
              fontSize: "16px",
              border: "none",
              borderRadius: "8px",
              cursor: "pointer",
              fontWeight: "bold",
            }}
          >
            ❌ Cancelar
          </button>
        </div>

        {/* Selected Card Info */}
        {selectedIndex !== null && (
          <div
            style={{
              marginTop: "20px",
              padding: "15px",
              background: "rgba(102, 126, 234, 0.1)",
              border: `1px solid ${directionColor}`,
              borderRadius: "8px",
              textAlign: "center",
            }}
          >
            <p style={{ margin: 0, fontSize: "14px" }}>
              📋 Seleccionaste:{" "}
              <strong style={{ color: directionColor }}>
                {myHand[selectedIndex]?.t ||
                  myHand[selectedIndex]?.label ||
                  `Carta ${selectedIndex + 1}`}
              </strong>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
