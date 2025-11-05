export default function EndOverlay({ visible, winner, reason, onBackToLobby }) {
  if (!visible) return null;

  return (
    <div
      className="end-overlay"
      style={{
        position: "absolute",
        inset: 0,
        background: "linear-gradient(135deg, rgba(0,0,0,0.85) 0%, rgba(20,20,40,0.9) 100%)",
        backdropFilter: "blur(5px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 999,
        animation: "fadeIn 0.4s ease-out",
      }}
    >
      <div
        style={{
          background: "linear-gradient(to bottom, #ffffff, #f8f9fa)",
          padding: "2.5rem 3rem",
          borderRadius: 16,
          boxShadow: "0 20px 60px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.1)",
          minWidth: 420,
          maxWidth: 600,
          textAlign: "center",
          transform: "scale(1)",
          animation: "scaleIn 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)",
        }}
      >
        {/* Título */}
        <div style={{ 
          fontSize: 32, 
          fontWeight: 700,
          marginBottom: 8,
          color: "#1e293b",
          letterSpacing: "-0.5px",
          textTransform: "uppercase",
        }}>
          Partida Finalizada
        </div>
        
        {/* Línea decorativa */}
        <div style={{
          width: "80px",
          height: "4px",
          background: "linear-gradient(90deg, transparent, #3b82f6, transparent)",
          margin: "16px auto 24px",
          borderRadius: "2px",
        }} />
        
        {/* Razón */}
        {reason && (
          <div style={{ 
            marginBottom: 24, 
            fontSize: 17, 
            fontWeight: 500,
            color: '#64748b',
            lineHeight: "1.6",
            padding: "0 20px",
          }}>
            {reason === "social_disgrace_victory" 
              ? "Todos en desgracia social, gana el asesino"
              : reason === "social_disgrace_defeat"
              ? "Todos en desgracia social, gana el asesino"
              : reason === "social_disgrace"
              ? "Todos en desgracia social, gana el asesino"
              : reason}
          </div>
        )}
        
        {/* Ganador(es) */}
        {winner && (
          <div style={{ 
            marginTop: 20,
            marginBottom: 32,
            padding: '20px 24px',
            background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
            borderRadius: 12,
            border: '2px solid #3b82f6',
            boxShadow: '0 4px 12px rgba(59, 130, 246, 0.2)',
          }}>
            <div style={{
              fontSize: 14,
              fontWeight: 600,
              color: '#64748b',
              marginBottom: 8,
              textTransform: 'uppercase',
              letterSpacing: '1px',
            }}>
              {winner.includes(',') ? 'Ganadores' : 'Ganador'}
            </div>
            <div style={{
              fontSize: 24,
              fontWeight: 700,
              color: '#1e40af',
              lineHeight: '1.4',
            }}>
              {winner}
            </div>
          </div>
        )}

        {/* Botón */}
        {typeof onBackToLobby === "function" && (
          <button
            onClick={onBackToLobby}
            style={{
              marginTop: 8,
              fontSize: 16,
              fontWeight: 600,
              padding: "14px 32px",
              borderRadius: 10,
              border: "none",
              cursor: "pointer",
              background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
              color: "white",
              boxShadow: "0 4px 14px rgba(59, 130, 246, 0.4)",
              transition: "all 0.3s ease",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
            }}
            onMouseEnter={(e) => {
              e.target.style.transform = "translateY(-2px)";
              e.target.style.boxShadow = "0 6px 20px rgba(59, 130, 246, 0.5)";
            }}
            onMouseLeave={(e) => {
              e.target.style.transform = "translateY(0)";
              e.target.style.boxShadow = "0 4px 14px rgba(59, 130, 246, 0.4)";
            }}
          >
            Volver al Lobby
          </button>
        )}
      </div>
      
      {/* Animaciones CSS */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.8);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
}
