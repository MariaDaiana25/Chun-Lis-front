import React, { useEffect, useState } from 'react';
import murdererImg from '../../assets/cards/03-secret_murderer.png';
import accompliceImg from '../../assets/cards/04-secret_accomplice.png';
import secretFrontImg from '../../assets/cards/05-secret_front.png';
import secretBackImg from '../../assets/cards/06-secret_back.png';

const SecretRevealNotification = ({ playerName, secret, isMurderer, isAccomplice, isSocialDisgrace, isRemovedSocialDisgrace, isSecretHidden, onComplete }) => {
  const [flipped, setFlipped] = useState(false);

  // Detectar si es cómplice automáticamente si no se especifica
  const isAccompliceDetected = isAccomplice || (secret && (
    secret.toLowerCase().includes("accomplice") || 
    secret === "You're the Accomplice!" || 
    secret === "You're the Accomplice!!"
  ));

  useEffect(() => {
    // Iniciar animación después de un pequeño delay
    const flipTimer = setTimeout(() => {
      setFlipped(true);
    }, 300);

    // Duración según el tipo de secreto
    let duration = 3500; // Normal
    if (isMurderer) duration = 5000; // Asesino: 5 segundos
    if (isAccompliceDetected) duration = 4000; // Cómplice: 4 segundos
    if (isSocialDisgrace) duration = 5000; // Desgracia social: 5 segundos
    if (isRemovedSocialDisgrace) duration = 4000; // Salida de desgracia: 4 segundos
    if (isSecretHidden) duration = 3000; // Secreto ocultado: 3 segundos
    
    // Auto-cerrar después del tiempo correspondiente
    const closeTimer = setTimeout(() => {
      if (onComplete) onComplete();
    }, duration);

    return () => {
      clearTimeout(flipTimer);
      clearTimeout(closeTimer);
    };
  }, [onComplete, isMurderer, isAccompliceDetected, isSocialDisgrace, isRemovedSocialDisgrace, isSecretHidden]);

  const getSecretImage = (secretText) => {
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
          color: isMurderer 
            ? '#FF0000' 
            : isSocialDisgrace 
            ? '#8B00FF'
            : isRemovedSocialDisgrace
            ? '#00FF00'
            : isSecretHidden
            ? '#4169E1'
            : isAccompliceDetected 
            ? '#FF6B00' 
            : '#FFD700',
          fontSize: isMurderer || isSocialDisgrace 
            ? '32px' 
            : isRemovedSocialDisgrace || isSecretHidden || isAccompliceDetected 
            ? '30px' 
            : '28px',
          fontWeight: 'bold',
          textShadow: isMurderer 
            ? '0 0 10px rgba(255,0,0,0.8), 2px 2px 4px rgba(0,0,0,0.8)' 
            : isSocialDisgrace
            ? '0 0 10px rgba(139,0,255,0.8), 2px 2px 4px rgba(0,0,0,0.8)'
            : isRemovedSocialDisgrace
            ? '0 0 10px rgba(0,255,0,0.8), 2px 2px 4px rgba(0,0,0,0.8)'
            : isSecretHidden
            ? '0 0 10px rgba(65,105,225,0.8), 2px 2px 4px rgba(0,0,0,0.8)'
            : isAccompliceDetected
            ? '0 0 10px rgba(255,107,0,0.7), 2px 2px 4px rgba(0,0,0,0.8)'
            : '2px 2px 4px rgba(0,0,0,0.8)',
          animation: isMurderer 
            ? 'pulse 1s ease-in-out infinite' 
            : isSocialDisgrace
            ? 'pulse 1s ease-in-out infinite'
            : isRemovedSocialDisgrace
            ? 'bounce 0.8s ease-in-out infinite'
            : isSecretHidden
            ? 'fadeInOut 1.5s ease-in-out infinite'
            : isAccompliceDetected 
            ? 'shake 0.5s ease-in-out infinite' 
            : 'slideDown 0.5s ease-out',
        }}
      >
        {isMurderer 
          ? '¡EL ASESINO HA SIDO REVELADO!' 
          : isSocialDisgrace
          ? `¡${playerName.toUpperCase()} HA CAÍDO EN DESGRACIA SOCIAL!`
          : isRemovedSocialDisgrace
          ? `¡${playerName.toUpperCase()} SALIÓ DE DESGRACIA SOCIAL!`
          : isSecretHidden
          ? `¡Secreto de ${playerName.toUpperCase()} fue ocultado!`
          : isAccompliceDetected 
          ? `¡${playerName.toUpperCase()} ES EL CÓMPLICE!` 
          : `${playerName} ha revelado un secreto!`}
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
            // Para "removed_social_disgrace" o "secret_hidden": empieza en 180° (mostrando secreto) y va a 0° (dorso)
            // Para casos normales: empieza en 0° (dorso) y va a 180° (secreto)
            transform: (isRemovedSocialDisgrace || isSecretHidden)
              ? (flipped ? 'rotateY(0deg)' : 'rotateY(180deg)')
              : (flipped ? 'rotateY(180deg)' : 'rotateY(0deg)'),
            transition: 'transform 0.8s ease-in-out',
          }}
        >
          {/* Cara frontal: Dorso negro (se ve al inicio en casos normales, al final en removed) */}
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
          
          {/* Cara trasera: Secreto revelado (se ve después del giro en normal, al inicio en removed) */}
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
        
        @keyframes shake {
          0%, 100% {
            transform: translateX(0) rotate(0deg);
          }
          10%, 30%, 50%, 70%, 90% {
            transform: translateX(-5px) rotate(-1deg);
          }
          20%, 40%, 60%, 80% {
            transform: translateX(5px) rotate(1deg);
          }
        }
        
        @keyframes bounce {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-15px);
          }
        }
        
        @keyframes fadeInOut {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.5;
          }
        }
      `}</style>
    </div>
  );
};

export default SecretRevealNotification;
