import React, { useEffect, useState } from 'react';
import murdererImg from '../../assets/cards/03-secret_murderer.png';
import accompliceImg from '../../assets/cards/04-secret_accomplice.png';
import secretFrontImg from '../../assets/cards/05-secret_front.png';
import secretBackImg from '../../assets/cards/06-secret_back.png';

const SecretRevealNotification = ({ playerName, secret, isMurderer, onComplete }) => {
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    // Iniciar animación después de un pequeño delay
    const flipTimer = setTimeout(() => {
      setFlipped(true);
    }, 300);

    // Si es el asesino, mostrar la notificación por más tiempo (5 segundos)
    // Si no, mantener los 3.5 segundos originales
    const duration = isMurderer ? 5000 : 3500;
    
    // Auto-cerrar después del tiempo correspondiente
    const closeTimer = setTimeout(() => {
      if (onComplete) onComplete();
    }, duration);

    return () => {
      clearTimeout(flipTimer);
      clearTimeout(closeTimer);
    };
  }, [onComplete, isMurderer]);

  const getSecretImage = (secretText) => {
    console.log("🎴 Secret recibido:", secretText);
    const secretStr = String(secretText || "").toLowerCase();
    
    if (secretStr.includes("murderer")) {

      return murdererImg;
    }
    if (secretStr.includes("accomplice")) {

      return accompliceImg;
    }
    

    return secretBackImg; // Secreto genérico
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.8)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
        animation: 'fadeIn 0.3s ease-in',
      }}
    >
      <div
        style={{
          marginBottom: '30px',
          color: isMurderer ? '#FF0000' : '#FFD700',
          fontSize: isMurderer ? '32px' : '28px',
          fontWeight: 'bold',
          textShadow: isMurderer 
            ? '0 0 10px rgba(255,0,0,0.8), 2px 2px 4px rgba(0,0,0,0.8)' 
            : '2px 2px 4px rgba(0,0,0,0.8)',
          animation: isMurderer ? 'pulse 1s ease-in-out infinite' : 'slideDown 0.5s ease-out',
        }}
      >
        {isMurderer ? '💀 ¡EL ASESINO HA SIDO REVELADO! 💀' : `${playerName} ha revelado un secreto!`}
      </div>

      <div
        style={{
          perspective: '1000px',
          width: '200px',
          height: '294px',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            transformStyle: 'preserve-3d',
            transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
            transition: 'transform 0.8s ease-in-out',
          }}
        >
          {/* Cara frontal: Dorso negro (se ve al inicio, contenedor en 0°) */}
          <div
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
            }}
          >
            <img
              src={secretFrontImg}
              alt="Secret Back"
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '12px',
                boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
                objectFit: 'cover',
              }}
            />
          </div>
          
          {/* Cara trasera: Secreto revelado (se ve después del giro, contenedor en 180°) */}
          <div
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
            }}
          >
            <img
              src={getSecretImage(secret)}
              alt="Revealed Secret"
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '12px',
                boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
                objectFit: 'cover',
              }}
            />
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @keyframes pulse {
          0%, 100% {
            transform: scale(1);
            opacity: 1;
          }
          50% {
            transform: scale(1.05);
            opacity: 0.9;
          }
        }
      `}</style>
    </div>
  );
};

export default SecretRevealNotification;
