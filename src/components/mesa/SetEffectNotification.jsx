import React, { useEffect, useState } from "react";
import "../../styles/SetEffectNotification.css";

/**
 * 🎴 Componente: Notificación de Efectos de Detective
 * 
 * Muestra una animación cuando se activa un efecto especial al jugar un set.
 * Incluye icono del detective, mensaje descriptivo y tipo de efecto.
 * 
 * @param {Object} props
 * @param {Object} props.effect - Configuración del efecto activado
 * @param {string} props.effect.detective - Nombre del detective
 * @param {string} props.effect.type - Tipo de efecto
 * @param {string} props.effect.message - Mensaje a mostrar
 * @param {boolean} props.effect.automatic - Si es automático o requiere acción
 * @param {Function} props.onClose - Callback cuando se cierra la notificación
 * @param {number} props.duration - Duración en ms (por defecto 4000)
 */
const SetEffectNotification = ({ 
  effect, 
  onClose, 
  duration = 4000 
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    // Animación de entrada
    const showTimer = setTimeout(() => {
      setIsVisible(true);
    }, 100);

    // Auto-cerrar solo para efectos automáticos
    let hideTimer;
    if (effect.automatic) {
      hideTimer = setTimeout(() => {
        handleClose();
      }, duration);
    }

    return () => {
      clearTimeout(showTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [effect.automatic, duration]);

  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => {
      setIsVisible(false);
      onClose();
    }, 300);
  };

  if (!effect) return null;

  const getEffectIcon = () => {
    switch (effect.type) {
      case "draw_extra":
        return "🎴";
      case "reveal_secret":
        return "🔍";
      case "exchange_draft":
        return "🔄";
      case "force_discard":
        return "🎯";
      case "protection":
        return "🛡️";
      case "combo_draw":
        return "👫";
      default:
        return "✨";
    }
  };

  const getEffectColor = () => {
    const colors = {
      "draw_extra": "#4CAF50",
      "reveal_secret": "#2196F3",
      "exchange_draft": "#FF9800",
      "force_discard": "#F44336",
      "protection": "#9C27B0",
      "combo_draw": "#E91E63"
    };
    return colors[effect.type] || "#607D8B";
  };

  const getActionText = () => {
    if (effect.automatic) {
      return "¡Efecto aplicado!";
    }
    return "¡Haz clic para continuar!";
  };

  return (
    <div className={`effect-notification-overlay ${isVisible ? "show" : ""} ${isExiting ? "exit" : ""}`}>
      <div 
        className="effect-notification-card"
        style={{ borderColor: getEffectColor() }}
      >
        {/* Header con detective */}
        <div className="effect-header" style={{ backgroundColor: getEffectColor() }}>
          <span className="effect-icon">{getEffectIcon()}</span>
          <h3 className="effect-detective">{effect.detective}</h3>
        </div>

        {/* Mensaje del efecto */}
        <div className="effect-body">
          <p className="effect-message">{effect.message}</p>
          
          {!effect.automatic && (
            <div className="effect-action-required">
              <span className="action-icon">👆</span>
              <span className="action-text">Se requiere tu acción</span>
            </div>
          )}
        </div>

        {/* Footer con tipo de efecto */}
        <div className="effect-footer">
          <span className="effect-type">
            {effect.automatic ? "Automático" : "Interactivo"}
          </span>
          <span className="effect-action">{getActionText()}</span>
        </div>

        {/* Botón cerrar para efectos interactivos */}
        {!effect.automatic && (
          <button 
            className="effect-close-btn"
            onClick={handleClose}
            aria-label="Cerrar notificación"
          >
            ✕
          </button>
        )}

        {/* Barra de progreso para efectos automáticos */}
        {effect.automatic && (
          <div 
            className="effect-progress"
            style={{ 
              backgroundColor: getEffectColor(),
              animationDuration: `${duration}ms`
            }}
          />
        )}
      </div>
    </div>
  );
};

export default SetEffectNotification;
