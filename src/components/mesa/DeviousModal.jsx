import React, { useState } from "react";
import { cardImages } from "../../assets/cards/cardImages.js";

export default function DeviousModal({
  open,
  onClose,
  card,
  mySecrets = [],
  onConfirm,
  disabledCancel = false,
}) {
  if (!open || !card) return null;

  const imgSrc = cardImages[card.t] || null;
  const [selectedIndex, setSelectedIndex] = useState(null);

  const getDescription = (t) => {
    if (!t) return "";
    if (t.toLowerCase().includes("faux")) {
      return (
        "If you have received this card from another player, you must reveal a secret card of your choice. " +
        "This card can only be used during a Card Trade or a Dead Card Folly."
      );
    }
    if (t.toLowerCase().includes("blackmailed")) {
      return (
        "You have been blackmailed! If you have received this card from another player, you must show them one secret card of their choice, " +
        "before returning it face-down to your secrets. This action cannot be cancelled by a 'Not so fast...' card. " +
        "This card can only be used during a Card Trade or a Dead Card Folly."
      );
    }
    return "Devious card received.";
  };

  const description = getDescription(card.t);

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0,0,0,0.85)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 2000,
        padding: 20,
      }}
      onClick={(e) => { if (e.target === e.currentTarget && !disabledCancel) onClose(); }}
    >
      <div
        style={{
          width: 720,
          maxWidth: "100%",
          background: "linear-gradient(135deg,#10121a 0%, #182033 100%)",
          color: "#fff",
          borderRadius: 12,
          padding: 20,
          boxShadow: "0 12px 40px rgba(0,0,0,0.6)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ minWidth: 220 }}>
            {imgSrc ? (
              <img src={imgSrc} alt={card.t} style={{ width: "100%", borderRadius: 8 }} />
            ) : (
              <div style={{ width: "100%", height: 320, background: "#222", borderRadius: 8 }} />
            )}
          </div>

          <div style={{ flex: 1 }}>
            <h2 style={{ marginTop: 0, color: "#ffd966" }}>{card.t}</h2>
            <p style={{ color: "#ddd", lineHeight: 1.4 }}>{description}</p>

            <div style={{ marginTop: 12 }}>
              <h4 style={{ margin: "8px 0" }}>Selecciona un secreto a revelar / mostrar</h4>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {Array.isArray(mySecrets) && mySecrets.length ? (
                  mySecrets.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => setSelectedIndex(i)}
                      style={{
                        minWidth: 80,
                        padding: 8,
                        borderRadius: 8,
                        background: selectedIndex === i ? "#ffd966" : "#2a2f3a",
                        color: selectedIndex === i ? "#000" : "#fff",
                        border: "none",
                        cursor: "pointer",
                      }}
                    >
                      {typeof s === "string" ? (s.length > 18 ? s.slice(0, 18) + "..." : s) : `Secreto ${i + 1}`}
                    </button>
                  ))
                ) : (
                  <div style={{ color: "#aaa" }}>No tienes secretos visibles para elegir.</div>
                )}
              </div>
            </div>

            <div style={{ marginTop: 18, display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => { if (!disabledCancel) onClose(); }}
                disabled={disabledCancel}
                style={{
                  padding: "10px 18px",
                  borderRadius: 8,
                  border: "none",
                  background: disabledCancel ? "#444" : "#555",
                  color: "#fff",
                  cursor: disabledCancel ? "not-allowed" : "pointer",
                }}
              >
                Cancelar
              </button>

              <button
                onClick={() => onConfirm(selectedIndex)}
                disabled={selectedIndex === null}
                style={{
                  padding: "10px 18px",
                  borderRadius: 8,
                  border: "none",
                  background: selectedIndex === null ? "#333" : "linear-gradient(135deg,#ff6b6b,#ffd966)",
                  color: selectedIndex === null ? "#999" : "#000",
                  cursor: selectedIndex === null ? "not-allowed" : "pointer",
                }}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
