/**
 * 🎴 Configuración de Efectos de Detectives
 * 
 * Define los efectos especiales que se activan cuando se juega cada tipo de detective.
 * Cada efecto tiene un tipo, parámetros y condiciones de activación.
 */

// Tipos de efectos disponibles
export const EFFECT_TYPES = {
  DRAW_EXTRA: "draw_extra",              // Robar cartas adicionales
  REVEAL_SECRET: "reveal_secret",        // Revelar secreto de oponente (tú eliges cuál)
  REQUEST_REVEAL_SECRET: "request_reveal_secret", // Solicitar que oponente revele un secreto (él elije)
  HIDE_SECRET: "hide_secret",            // Ocultar secreto revelado de oponente
  EXCHANGE_DRAFT: "exchange_draft",      // Intercambiar cartas con draft
  FORCE_DISCARD: "force_discard",        // Forzar descarte a oponente
  PROTECTION: "protection",              // Protección contra robos
  COMBO_DRAW: "combo_draw",              // Robo combo (Tommy & Tuppence)
  STEAL_CARD: "steal_card",              // Robar carta de oponente
  BLOCK_STEAL: "block_steal",            // Bloquear robo de set
  DOUBLE_TURN: "double_turn",            // Turno doble
  NONE: "none"                           // Sin efecto especial
};

// Configuración de efectos por detective
export const DETECTIVE_EFFECTS = {
  "Hercule Poirot": {
    name: "Hercule Poirot",
    requiredCards: 3,
    effect: {
      type: EFFECT_TYPES.DRAW_EXTRA,
      amount: 1,
      source: "deck",
      description: "Roba 1 carta extra del mazo principal",
      icon: "🎴",
      automatic: true, // Se ejecuta automáticamente
    },
    message: "Hercule Poirot usa su deducción: ¡Roba 1 carta extra!",
    color: "#8B4513" // Marrón
  },

  "Miss Marple": {
    name: "Miss Marple",
    requiredCards: 3,
    effect: {
      type: EFFECT_TYPES.REVEAL_SECRET,
      targetRequired: true,
      targetType: "opponent",
      duration: "until_next_turn",
      description: "Elige un oponente para ver su secreto",
      icon: "🔍",
      automatic: false, // Requiere interacción
    },
    message: "Miss Marple observa atentamente: ¡Elige un secreto para revelar!",
    color: "#FF69B4" // Rosa
  },

  "Mr Satterthwaite": {
    name: "Mr Satterthwaite",
    requiredCards: 2,
    effect: {
      type: EFFECT_TYPES.REQUEST_REVEAL_SECRET,
      targetRequired: true,
      targetType: "opponent",
      description: "Elige un oponente para que revele uno de sus secretos",
      icon: "🎭",
      automatic: false, // Requiere elegir al oponente
    },
    message: "Mr Satterthwaite observa: ¡Un oponente debe revelar un secreto!",
    color: "#4169E1" // Azul real
  },

  "Parker Pyne": {
    name: "Parker Pyne",
    requiredCards: 2,
    effect: {
      type: EFFECT_TYPES.HIDE_SECRET,
      targetRequired: true,
      targetType: "opponent_revealed_secret",
      description: "Elige un secreto revelado de un oponente para ocultarlo (remover social disgrace)",
      icon: "🎯",
      automatic: false, // Requiere elegir objetivo y secreto revelado
    },
    message: "Parker Pyne soluciona problemas: ¡Oculta un secreto revelado!",
    color: "#DAA520" // Dorado
  },

  "Lady Eileen 'Bundle' Brent": {
    name: "Lady Eileen 'Bundle' Brent",
    requiredCards: 2,
    effect: {
      type: EFFECT_TYPES.REQUEST_REVEAL_SECRET,
      targetRequired: true,
      targetType: "opponent",
      description: "Elige un oponente para que revele uno de sus secretos",
      icon: "�",
      automatic: false,
    },
    message: "Bundle Brent investiga: ¡Un oponente debe revelar un secreto!",
    color: "#9370DB" // Púrpura
  },

  "Tommy Beresford": {
    name: "Tommy Beresford",
    requiredCards: 2,
    effect: {
      type: EFFECT_TYPES.REQUEST_REVEAL_SECRET,
      targetRequired: true,
      targetType: "opponent",
      description: "Elige un oponente para que revele uno de sus secretos",
      icon: "�️",
      automatic: false,
    },
    message: "Tommy Beresford investiga: ¡Un oponente debe revelar un secreto!",
    color: "#20B2AA" // Turquesa
  },

  "Tuppence Beresford": {
    name: "Tuppence Beresford",
    requiredCards: 2,
    effect: {
      type: EFFECT_TYPES.REQUEST_REVEAL_SECRET,
      targetRequired: true,
      targetType: "opponent",
      description: "Elige un oponente para que revele uno de sus secretos",
      icon: "�️‍♀️",
      automatic: false,
    },
    message: "Tuppence Beresford investiga: ¡Un oponente debe revelar un secreto!",
    color: "#20B2AA" // Turquesa
  }
};

// Cartas especiales sin efecto de detective
export const SPECIAL_CARDS = {
  "Harley Quin Wildcard": {
    name: "Comodín",
    effect: {
      type: EFFECT_TYPES.NONE,
      description: "Comodín - Puede sustituir cualquier detective"
    }
  },
  "Ariadne Oliver": {
    name: "Ariadne Oliver",
    effect: {
      type: EFFECT_TYPES.REQUEST_REVEAL_SECRET,
      targetRequired: true,
      targetType: "set_owner", // Especial: el dueño del set debe revelar
      description: "Se agrega al set de otro jugador. El dueño del set debe revelar uno de sus secretos",
      icon: "🎭",
      automatic: false,
      special: "ariadne" // Flag especial para lógica única
    },
    message: "Ariadne Oliver se infiltra: ¡El dueño del set debe revelar un secreto!",
    color: "#9C27B0" // Púrpura
  },
  "Another Victim": {
    name: "Another Victim",
    effect: {
      type: EFFECT_TYPES.NONE,
      description: "Permite robar un set completo"
    }
  }
};

/**
 * Detecta si un set tiene un combo de Tommy & Tuppence
 * @param {Array<string>} cards - Cartas del set
 * @returns {boolean}
 */
export const hasBeresfordCombo = (cards) => {
  const hasTommy = cards.some(card => card === "Tommy Beresford");
  const hasTuppence = cards.some(card => card === "Tuppence Beresford");
  return hasTommy && hasTuppence;
};

/**
 * Obtiene la configuración de efecto para un tipo de detective
 * @param {string} detectiveType - Tipo de detective
 * @param {Array<string>} cards - Cartas del set (para validar combos)
 * @returns {Object|null} Configuración del efecto o null si no tiene
 */
export const getDetectiveEffect = (detectiveType, cards = []) => {
  const config = DETECTIVE_EFFECTS[detectiveType];
  
  if (!config) return null;

  // Validar combos condicionales
  if (config.effect.conditional) {
    if (detectiveType === "Tommy Beresford" || detectiveType === "Tuppence Beresford") {
      if (!hasBeresfordCombo(cards)) {
        return null; // No se activa el efecto sin el combo
      }
    }
  }

  return {
    ...config.effect,
    message: config.message,
    color: config.color,
    detectiveName: config.name
  };
};

/**
 * Verifica si un efecto requiere interacción del usuario
 * @param {string} effectType - Tipo de efecto
 * @returns {boolean}
 */
export const requiresUserInteraction = (effectType) => {
  const config = Object.values(DETECTIVE_EFFECTS).find(
    d => d.effect.type === effectType
  );
  return config ? !config.effect.automatic : false;
};

/**
 * Obtiene el mensaje descriptivo de un efecto
 * @param {string} detectiveType - Tipo de detective
 * @returns {string}
 */
export const getEffectMessage = (detectiveType) => {
  const config = DETECTIVE_EFFECTS[detectiveType];
  return config ? config.message : "Efecto activado";
};

/**
 * Obtiene el color asociado a un detective
 * @param {string} detectiveType - Tipo de detective
 * @returns {string}
 */
export const getDetectiveColor = (detectiveType) => {
  const config = DETECTIVE_EFFECTS[detectiveType];
  return config ? config.color : "#666";
};

/**
 * Valida si un jugador tiene protección activa contra un tipo de acción
 * @param {Array<Object>} activeEffects - Efectos activos del jugador
 * @param {string} actionType - Tipo de acción ("steal", "force_discard", etc.)
 * @returns {boolean}
 */
export const hasProtectionAgainst = (activeEffects, actionType) => {
  return activeEffects.some(effect => 
    effect.type === EFFECT_TYPES.PROTECTION && 
    effect.against?.includes(actionType)
  );
};

export default {
  EFFECT_TYPES,
  DETECTIVE_EFFECTS,
  SPECIAL_CARDS,
  hasBeresfordCombo,
  getDetectiveEffect,
  requiresUserInteraction,
  getEffectMessage,
  getDetectiveColor,
  hasProtectionAgainst
};
