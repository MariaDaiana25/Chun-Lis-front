import PropTypes from 'prop-types';
import '../../styles/RoleInfo.css';

/**
 * Componente que muestra la información del asesino y cómplice
 * Solo visible para el asesino y el cómplice
 */
export default function RoleInfo({ myRole, murdererInfo, accompliceInfo }) {
  // Si el jugador no es asesino ni cómplice, no mostrar nada
  if (!myRole || (myRole !== "murderer" && myRole !== "accomplice")) {
    return null;
  }

  return (
    <div className="role-info-container">
      <div className="role-info-content">
        {/* Información del asesino */}
        {murdererInfo && (
          <div className="role-card murderer-card">
            <div className="role-name">🔪 {murdererInfo.playerName}</div>
          </div>
        )}

        {/* Información del cómplice */}
        {accompliceInfo && (
          <div className="role-card accomplice-card">
            <div className="role-name">🤝 {accompliceInfo.playerName}</div>
          </div>
        )}
      </div>
    </div>
  );
}

RoleInfo.propTypes = {
  myRole: PropTypes.oneOf(["murderer", "accomplice", null]),
  murdererInfo: PropTypes.shape({
    playerId: PropTypes.number,
    playerName: PropTypes.string,
  }),
  accompliceInfo: PropTypes.shape({
    playerId: PropTypes.number,
    playerName: PropTypes.string,
  }),
};
