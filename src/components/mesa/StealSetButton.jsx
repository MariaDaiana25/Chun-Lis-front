import React, { useState } from 'react';

const StealSetButton = ({ 
  targetPlayerId, 
  setIndex, 
  onStealSet,
  disabled = false,
  playerHasAnotherVictim = false
}) => {
  const [confirming, setConfirming] = useState(false);

  const handleClick = () => {
    if (!playerHasAnotherVictim) {
      alert("Necesitas la carta 'Another Victim' para robar este set");
      return;
    }
    setConfirming(true);
  };

  const handleConfirm = async () => {
    setConfirming(false);
    try {
      await onStealSet(targetPlayerId, setIndex);
    } catch (error) {
      // El error ya se maneja en el hook
    }
  };

  const handleCancel = () => {
    setConfirming(false);
  };

  if (!playerHasAnotherVictim) {
    return null; // No mostrar botón si no tiene la carta
  }

  return (
    <>
      <button
        onClick={handleClick}
        disabled={disabled}
        className="steal-set-btn"
        title="Robar este set con 'Another Victim'"
        style={{
          padding: '6px 12px',
          fontSize: '12px',
          background: 'linear-gradient(135deg, #dc3545, #c82333)',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          cursor: 'pointer',
          fontWeight: '600',
          marginTop: '8px'
        }}
      >
        Robar Set
      </button>

      {confirming && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            background: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }}
        >
          <div
            style={{
              background: '#2b0a0a',
              color: 'white',
              padding: '20px',
              borderRadius: '12px',
              border: '1px solid rgba(255,255,255,0.2)',
              maxWidth: '400px',
              textAlign: 'center'
            }}
          >
            <h3 style={{ margin: '0 0 16px 0', color: '#f0eade' }}>
              Confirmar Robo
            </h3>
            <p style={{ margin: '0 0 20px 0', lineHeight: '1.4' }}>
              ¿Estás seguro de que quieres robar este set usando la carta "Another Victim"?
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                onClick={handleCancel}
                style={{
                  padding: '8px 16px',
                  background: 'transparent',
                  color: '#f0eade',
                  border: '1px solid #f0eade',
                  borderRadius: '6px',
                  cursor: 'pointer'
                }}
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirm}
                style={{
                  padding: '8px 16px',
                  background: '#dc3545',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: '600'
                }}
              >
                Robar Set
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default StealSetButton;
