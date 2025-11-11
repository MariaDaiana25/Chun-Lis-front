import React from "react";

export default function DetectiveTargetSelector({ opponents, onSelect, selectedId, onConfirm, loading, message }) {
  return (
    <div style={{
      background: "#fff",
      borderRadius: 12,
      padding: 32,
      minWidth: 320,
      maxWidth: 480,
      boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
      position: "relative"
    }}>
      <h2 style={{ marginBottom: 8 }}>{message || "Selecciona un jugador rival"}</h2>
      <p style={{ marginBottom: 20, color: "#666", fontSize: "0.9rem" }}>
        El jugador seleccionado deberá revelar uno de sus secretos
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {opponents.map((op) => (
          <button
            key={op.id}
            style={{
              padding: 12,
              borderRadius: 8,
              background: selectedId === op.id ? "#1976d2" : "#eee",
              color: selectedId === op.id ? "#fff" : "#222",
              fontWeight: 600,
              border: "none",
              cursor: "pointer"
            }}
            onClick={() => onSelect(op.id)}
          >
            {op.name || `Jugador ${op.id}`}
          </button>
        ))}
      </div>
      <button
        style={{
          marginTop: 24,
          padding: "12px 24px",
          background: selectedId ? "#43a047" : "#bbb",
          color: "#fff",
          border: "none",
          borderRadius: 8,
          fontWeight: 600,
          fontSize: "1rem",
          cursor: selectedId ? "pointer" : "not-allowed"
        }}
        disabled={!selectedId || loading}
        onClick={onConfirm}
      >
        Confirmar
      </button>
    </div>
  );
}
