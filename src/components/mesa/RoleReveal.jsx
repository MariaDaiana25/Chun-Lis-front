import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';
import '../../styles/RoleReveal.css';

/**
 * Componente de revelación cinematográfica del rol
 * Muestra una animación impactante al inicio de la partida
 */
export default function RoleReveal({ myRole, murdererInfo, accompliceInfo, totalPlayers, onClose }) {
  const [phase, setPhase] = useState('intro');
  const [hasStarted, setHasStarted] = useState(false);
  
  useEffect(() => {
    if (!myRole || hasStarted) return;
    
    setHasStarted(true);
    const timers = [];
    
    console.log('🎬 Iniciando animación de rol:', {
      myRole,
      totalPlayers,
      accompliceInfo,
      murdererInfo
    });
    
    // Intro (2s) → Mostrar rol y compañero juntos (4s) → Cerrar
    timers.push(setTimeout(() => setPhase('reveal'), 2000));
    timers.push(setTimeout(() => {
      onClose && onClose();
    }, 6000));
    
    return () => timers.forEach(t => clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myRole]);
  
  if (!myRole || (myRole !== 'murderer' && myRole !== 'accomplice')) {
    return null;
  }
  
  const isMurderer = myRole === 'murderer';
  const partnerInfo = isMurderer ? accompliceInfo : murdererInfo;
  const partnerRole = isMurderer ? 'Cómplice' : 'Asesino';
  const partnerEmoji = isMurderer ? '🤝' : '🗡️';
  const hasPartner = totalPlayers >= 5;
  
  return (
    <div className={`role-reveal-overlay ${phase}`}>
      <div className="role-reveal-container">
        
        {/* Fase Intro */}
        {phase === 'intro' && (
          <div className="reveal-phase intro-phase">
            <div className="reveal-text pulse">
              Tu rol será revelado...
            </div>
          </div>
        )}
        
        {/* Fase: Mostrar Rol y Compañero juntos */}
        {phase === 'reveal' && (
          <div className={`reveal-phase role-phase ${isMurderer ? 'murderer' : 'accomplice'}`}>
            <div className="role-icon-large">
              {isMurderer ? '🗡️' : '🤝'}
            </div>
            <div className="role-title-large">
              {isMurderer ? '¡ERES EL ASESINO!' : '¡ERES EL CÓMPLICE!'}
            </div>
            <div className="role-subtitle">
              {isMurderer 
                ? 'Debes ocultar tu identidad y eliminar a los detectives'
                : 'Ayuda al asesino a mantener su secreto en las sombras'
              }
            </div>
            
            {/* Mostrar compañero si hay 5+ jugadores */}
            {hasPartner && partnerInfo && (
              <div className="partner-card" style={{ marginTop: '2rem' }}>
                <div className="partner-intro">
                  {isMurderer ? `Tu ${partnerRole.toLowerCase()} es:` : `El ${partnerRole.toLowerCase()} es:`}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '1rem' }}>
                  <div className="partner-icon">{partnerEmoji}</div>
                  <div>
                    <div className="partner-name">{partnerInfo.playerName}</div>
                    <div className="partner-role">{partnerRole}</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        
      </div>
      
      {/* Efectos de fondo */}
      <div className="reveal-bg-effects">
        <div className="reveal-particles"></div>
        <div className="reveal-glow"></div>
      </div>
    </div>
  );
}

RoleReveal.propTypes = {
  myRole: PropTypes.oneOf(['murderer', 'accomplice', null]),
  murdererInfo: PropTypes.shape({
    playerId: PropTypes.number,
    playerName: PropTypes.string,
  }),
  accompliceInfo: PropTypes.shape({
    playerId: PropTypes.number,
    playerName: PropTypes.string,
  }),
  totalPlayers: PropTypes.number,
  onClose: PropTypes.func,
};
