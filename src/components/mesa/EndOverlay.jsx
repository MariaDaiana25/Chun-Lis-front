// src/components/mesa/EndOverlay.jsx
export default function EndOverlay({ visible, winner, onBackToLobby }) {
  if (!visible) return null;

  return (
    <div
      className="end-overlay"
      style={{
        position: "absolute",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 999,
      }}
    >
      <div
        style={{
          background: "white",
          padding: "1rem 1.25rem",
          borderRadius: 12,
          fontSize: 22,
          fontWeight: 700,
          boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
          minWidth: 320,
          textAlign: "center",
        }}
      >
        🏁 Partida finalizada
        {winner && (
          <div style={{ marginTop: 8, fontWeight: 500 }}>
            Ganador: <b>{winner}</b>
          </div>
        )}

        {typeof onBackToLobby === "function" && (
          <button
            onClick={onBackToLobby}
            className="button-cp"
            style={{
              marginTop: 12,
              fontSize: 16,
              fontWeight: 600,
              padding: "8px 14px",
              borderRadius: 8,
              border: "none",
              cursor: "pointer",
            }}
          >
            Volver a ver Partidas
          </button>
        )}
      </div>
    </div>
  );
}
