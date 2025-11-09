import React, { useState, useEffect, useCallback } from 'react';
import secretBack from '../assets/cards/06-secret_back.png';
import secretMurderer from '../assets/cards/03-secret_murderer.png';
import secretAccomplice from '../assets/cards/04-secret_accomplice.png';

/**
 * Componente SecretsManager
 * Muestra los secretos del jugador (ocultos y revelados) y permite ocultarlos
 * 
 * Props:
 * - gameId: ID de la partida
 * - playerId: ID del jugador
 * - onClose: función para cerrar el modal
 */
export default function SecretsManager({ gameId, playerId, onClose }) {
  const [secrets, setSecrets] = useState({
    hidden: [],
    revealed: []
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hideLoading, setHideLoading] = useState(null);
  const [showConfirm, setShowConfirm] = useState(null);

  // Cargar secretos del jugador
  const loadSecrets = useCallback(async () => {
    if (!gameId || !playerId) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
      
      // Obtener secretos ocultos
      const hiddenRes = await fetch(
        `${baseUrl}/game/${gameId}/secretos?player_id=${playerId}`
      );
      
      if (!hiddenRes.ok) {
        throw new Error('Error al cargar secretos ocultos');
      }
      
      const hiddenData = await hiddenRes.json();
      
      // Obtener secretos revelados desde el modelo Player
      const revealedRes = await fetch(
        `${baseUrl}/player/game/${gameId}/players`,
        {
          headers: { 'X-Player-Id': String(playerId) }
        }
      );
      
      if (!revealedRes.ok) {
        throw new Error('Error al cargar secretos revelados');
      }
      
      const players = await revealedRes.json();
      const currentPlayer = players.find(p => p.id === Number(playerId));
      
      const revealedSecrets = currentPlayer?.revealed_secrets?.[String(playerId)] || [];
      
      setSecrets({
        hidden: Array.isArray(hiddenData?.secrets) ? hiddenData.secrets : [],
        revealed: Array.isArray(revealedSecrets) ? revealedSecrets : []
      });
    } catch (err) {
      console.error('Error cargando secretos:', err);
      setError('No se pudieron cargar los secretos');
    } finally {
      setLoading(false);
    }
  }, [gameId, playerId]);

  useEffect(() => {
    loadSecrets();
  }, [loadSecrets]);

  // Ocultar un secreto revelado
  const handleHideSecret = async (secret) => {
    setHideLoading(secret);
    setShowConfirm(null);
    
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';
      const response = await fetch(
        `${baseUrl}/game/${gameId}/secrets/hide`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Player-Id': String(playerId)
          },
          body: JSON.stringify({
            player_id: Number(playerId),
            game_id: String(gameId),
            secret: String(secret)
          })
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Error al ocultar secreto');
      }

      const data = await response.json();
      
      if (data.success) {
        // Actualizar estado local optimísticamente
        setSecrets(prev => ({
          hidden: [...prev.hidden, secret],
          revealed: prev.revealed.filter(s => s !== secret)
        }));
        
        // Recargar para confirmar desde el servidor
        await loadSecrets();
      }
    } catch (err) {
      console.error('Error al ocultar secreto:', err);
      alert(err.message || 'No se pudo ocultar el secreto. Intenta nuevamente.');
    } finally {
      setHideLoading(null);
    }
  };

  // Determinar si un secreto se puede ocultar
  const canHideSecret = (secret) => {
    const specialSecrets = [
      "You're the Murderer!!",
      "You're the Accomplice!",
      "You're the Accomplice!!"
    ];
    return !specialSecrets.includes(secret);
  };

  //  Obtener imagen del secreto
  const getSecretImage = (secret) => {
    if (secret === "You're the Murderer!!") {
      return secretMurderer;
    }
    if (secret === "You're the Accomplice!" || secret === "You're the Accomplice!!") {
      return secretAccomplice;
    }
    // Para "Secret" u otros secretos normales
    return secretBack;
  };

  const renderMurdererBody = () => {
    const isLoading = Object.keys(allPlayersSecrets).length === 0;

    return (
      <div className="murderer-secret-view">
        <h3 style={sectionTitleStyle}>Robar Secreto</h3>
        <p style={{ ...emptyTextStyle, textAlign: 'left', marginBottom: '24px' }}>
          Como {myRole === 'murderer' ? 'Asesino' : 'Cómplice'}, puedes ver
          todos los secretos. Solo puedes robar los que han sido revelados.
        </p>

        {isLoading ? (
          <div style={{ ...emptyTextStyle, padding: '30px' }}>
            Cargando secretos de jugadores...
          </div>
        ) : (
          Object.entries(allPlayersSecrets).map(([pId, pSecrets]) => (
            <div key={pId} style={sectionStyle}>
              <h4
                style={{
                  ...sectionTitleStyle,
                  fontSize: '16px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.2)',
                  paddingBottom: '8px',
                }}
              >
                {/* Aquí podrías mostrar el nombre del jugador si lo tuvieras */}
                Secretos del Jugador {pId}
                {Number(pId) === Number(playerId) ? ' (Tus Secretos)' : ''}
              </h4>

              {pSecrets.length === 0 ? (
                <p style={emptyTextStyle}>(Sin secretos)</p>
              ) : (
                <div style={cardsGridStyle}>
                  {pSecrets.map((secret) => (
                    <div
                      key={secret.id}
                      style={{
                        ...cardWrapperStyle,
                        alignItems: 'stretch',
                        gap: '12px',
                      }}
                    >
                      <img
                        src={getSecretImage(secret.name)} // Usar la función existente
                        alt={secret.name}
                        style={{
                          ...cardImageStyle,
                          opacity: secret.is_revealed ? 1 : 0.4,
                        }}
                      />
                      <p
                        style={{
                          ...cardLabelRevealedStyle,
                          flex: 1,
                          color: secret.is_revealed ? '#f0eade' : '#888',
                        }}
                      >
                        {secret.name}
                        <br />
                        <span
                          style={{
                            fontWeight: 'normal',
                            color: secret.is_revealed ? '#7CFC00' : '#aaa',
                            fontSize: '12px',
                          }}
                        >
                          {secret.is_revealed ? '(REVELADO)' : '(Oculto)'}
                        </span>
                      </p>

                      {/* ================================================
                        AQUÍ ESTÁ LA LÓGICA QUE PEDISTE
                        ================================================
                      */}
                      <button
                        style={{
                          ...hideButtonStyle, // Reusar el estilo del botón
                          opacity:
                            !secret.is_revealed ||
                            Number(pId) === Number(playerId)
                              ? 0.4
                              : 1,
                          cursor:
                            !secret.is_revealed ||
                            Number(pId) === Number(playerId)
                              ? 'not-allowed'
                              : 'pointer',
                          background:
                            !secret.is_revealed ||
                            Number(pId) === Number(playerId)
                              ? '#555'
                              : 'linear-gradient(135deg, #004d00, #002a00)', // Un color verde para robar
                        }}
                        // Deshabilitamos el botón si:
                        // 1. El secreto NO está revelado
                        // 2. El secreto es nuestro
                        disabled={
                          !secret.is_revealed || Number(pId) === Number(playerId)
                        }
                        title={
                          Number(pId) === Number(playerId)
                            ? 'No puedes robar tus propios secretos'
                            : !secret.is_revealed
                            ? 'Solo puedes robar secretos revelados'
                            : `Robar ${secret.name}`
                        }
                        onClick={() => {
                          // 'onStealSecret' es la función de Mesa.jsx
                          onStealSecret(pId, secret.id);
                        }}
                      >
                        Robar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    );
  };

  const renderMySecretsBody = () => {
    if (loading) {
      return (
        <div style={{ ...emptyTextStyle, padding: '30px' }}>
          Cargando secretos...
        </div>
      );
    }

    if (error) {
      return <div style={errorStyle}>{error}</div>;
    }

    // Este es tu JSX original
    return (
      <>
        {/* Secretos Ocultos */}
        <div style={sectionStyle}>
          <h3 style={sectionTitleStyle}>
            Secretos Ocultos ({secrets.hidden.length})
          </h3>
          <div style={cardsGridStyle}>
            {secrets.hidden.length === 0 ? (
              <p style={emptyTextStyle}>No tienes secretos ocultos</p>
            ) : (
              secrets.hidden.map((secret, idx) => (
                <div key={idx} style={cardWrapperStyle}>
                  <img
                    src={getSecretImage(secret)}
                    alt="Secreto oculto"
                    style={cardImageStyle}
                  />
                  <p style={cardLabelStyle}>Oculto</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Secretos Revelados */}
        <div style={sectionStyle}>
          <h3 style={sectionTitleStyle}>
            Secretos Revelados ({secrets.revealed.length})
          </h3>
          <div style={cardsGridStyle}>
            {secrets.revealed.length === 0 ? (
              <p style={emptyTextStyle}>No has revelado ningún secreto</p>
            ) : (
              secrets.revealed.map((secret, idx) => (
                <div key={idx} style={cardWrapperStyle}>
                  <img
                    src={getSecretImage(secret)}
                    alt={secret}
                    style={cardImageStyle}
                  />
                  <p style={cardLabelRevealedStyle}>{secret}</p>

                  {canHideSecret(secret) ? (
                    <button
                      onClick={() => setShowConfirm(secret)}
                      disabled={hideLoading === secret}
                      style={hideButtonStyle}
                    >
                      {hideLoading === secret ? 'Ocultando...' : ' Ocultar'}
                    </button>
                  ) : (
                    <p style={cannotHideTextStyle}>No se puede ocultar</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </>
    );
  };

  return (
    <>
      <div style={overlayStyle} onClick={onClose}>
        <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
          <div style={headerStyle}>
            <h2 style={titleStyle}>
              {/* Título condicional */}
              {isMurdererMode ? 'Panel del Asesino' : 'Tus Secretos'}
            </h2>
            <button onClick={onClose} style={closeButtonStyle}>
              ✕
            </button>
          </div>

          <div style={contentStyle}>
            {/* Lógica condicional principal */}
            {isMurdererMode ? renderMurdererBody() : renderMySecretsBody()}
          </div>

          <div style={footerStyle}>
            <button onClick={onClose} style={secondaryButtonStyle}>
              Cerrar
            </button>
          </div>
        </div>
      </div>

      {/* El modal de confirmación solo se muestra en "Mis Secretos" */}
      {!isMurdererMode && showConfirm && (
        <div style={confirmOverlayStyle} onClick={() => setShowConfirm(null)}>
          <div style={confirmModalStyle} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 16px 0', color: '#f0eade' }}>
              ¿Confirmar acción?
            </h3>
            <p style={{ margin: '0 0 24px 0', lineHeight: 1.5 }}>
              ¿Estás seguro que quieres ocultar este secreto?
              <br />
              <strong style={{ color: '#ffd700' }}>"{showConfirm}"</strong>
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button
                onClick={() => setShowConfirm(null)}
                style={cancelButtonStyle}
              >
                Cancelar
              </button>
              <button
                onClick={() => handleHideSecret(showConfirm)}
                style={confirmButtonStyle}
              >
                Sí, ocultar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Estilos (sin cambios)
const overlayStyle = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0, 0, 0, 0.8)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 10000,
  padding: '20px'
};

const modalStyle = {
  background: 'linear-gradient(145deg, #2b0a0a 0%, #1b0606 100%)',
  borderRadius: '16px',
  border: '2px solid rgba(139, 0, 0, 0.5)',
  boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
  maxWidth: '900px',
  width: '100%',
  maxHeight: '90vh',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden'
};

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '20px 24px',
  borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
};

const titleStyle = {
  margin: 0,
  color: '#f0eade',
  fontSize: '24px',
  fontWeight: 700
};

const closeButtonStyle = {
  background: 'transparent',
  border: 'none',
  color: '#f0eade',
  fontSize: '24px',
  cursor: 'pointer',
  padding: '4px 8px',
  borderRadius: '4px',
  transition: 'background 0.2s'
};

const contentStyle = {
  padding: '24px',
  overflowY: 'auto',
  flex: 1
};

const sectionStyle = {
  marginBottom: '32px'
};

const sectionTitleStyle = {
  margin: '0 0 16px 0',
  color: '#f0eade',
  fontSize: '18px',
  fontWeight: 600
};

const cardsGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
  gap: '16px'
};

const cardWrapperStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '8px',
  padding: '12px',
  background: 'rgba(0, 0, 0, 0.3)',
  borderRadius: '12px',
  border: '1px solid rgba(255, 255, 255, 0.1)'
};

const cardImageStyle = {
  width: '100%',
  maxWidth: '120px',
  height: 'auto',
  borderRadius: '8px',
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)'
};

const cardLabelStyle = {
  margin: 0,
  color: '#aaa',
  fontSize: '12px',
  fontStyle: 'italic'
};

const cardLabelRevealedStyle = {
  margin: 0,
  color: '#f0eade',
  fontSize: '13px',
  fontWeight: 600,
  textAlign: 'center'
};

const emptyTextStyle = {
  color: '#888',
  fontStyle: 'italic',
  textAlign: 'center',
  padding: '20px'
};

const hideButtonStyle = {
  padding: '8px 16px',
  background: 'linear-gradient(135deg, #8b0000, #5c0000)',
  color: 'white',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  fontSize: '13px',
  fontWeight: 600,
  transition: 'all 0.2s',
  width: '100%'
};

const cannotHideTextStyle = {
  margin: 0,
  color: '#ff6b6b',
  fontSize: '11px',
  fontStyle: 'italic',
  textAlign: 'center'
};

const footerStyle = {
  padding: '16px 24px',
  borderTop: '1px solid rgba(255, 255, 255, 0.1)',
  display: 'flex',
  justifyContent: 'flex-end'
};

const primaryButtonStyle = {
  padding: '10px 20px',
  background: '#8b0000',
  color: 'white',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  fontWeight: 600
};

const secondaryButtonStyle = {
  padding: '10px 20px',
  background: 'transparent',
  color: '#f0eade',
  border: '1px solid rgba(240, 234, 222, 0.3)',
  borderRadius: '8px',
  cursor: 'pointer',
  fontWeight: 600
};

const errorStyle = {
  padding: '16px',
  background: 'rgba(220, 53, 69, 0.2)',
  border: '1px solid rgba(220, 53, 69, 0.5)',
  borderRadius: '8px',
  color: '#ff6b6b',
  marginBottom: '16px'
};

const confirmOverlayStyle = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0, 0, 0, 0.9)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 10001
};

const confirmModalStyle = {
  background: '#2b0a0a',
  padding: '24px',
  borderRadius: '12px',
  border: '2px solid #8b0000',
  maxWidth: '400px',
  textAlign: 'center'
};

const cancelButtonStyle = {
  padding: '10px 20px',
  background: 'transparent',
  color: '#f0eade',
  border: '1px solid #f0eade',
  borderRadius: '8px',
  cursor: 'pointer',
  fontWeight: 600
};

const confirmButtonStyle = {
  padding: '10px 20px',
  background: '#8b0000',
  color: 'white',
  border: 'none',
  borderRadius: '8px',
  cursor: 'pointer',
  fontWeight: 600
};
