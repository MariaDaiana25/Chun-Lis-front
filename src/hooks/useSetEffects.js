import { useState, useEffect, useCallback, useRef } from "react";
import { 
  getDetectiveEffect, 
  EFFECT_TYPES,
  requiresUserInteraction,
  hasProtectionAgainst,
  hasBeresfordCombo
} from "../config/detectiveEffects";
import { cardService, gameService } from "../services/apiService";
import { secretService } from "../services/secretService";

/**
 * 🎴 Hook para Detectar y Ejecutar Efectos de Detectives
 * 
 * Detecta automáticamente cuando se juega un set y ejecuta su efecto especial.
 * Maneja efectos automáticos e interactivos (que requieren input del usuario).
 * 
 * @param {Object} params
 * @param {string} params.gameId - ID de la partida
 * @param {number} params.playerId - ID del jugador actual
 * @param {Function} params.onEffectActivated - Callback cuando se activa un efecto
 * @param {Function} params.onEffectCompleted - Callback cuando se completa un efecto
 * @returns {Object} Métodos y estado de efectos
 */
export const useSetEffects = ({ 
  gameId, 
  playerId, 
  onEffectActivated = () => {},
  onEffectCompleted = () => {} 
}) => {
  // Estado de efectos
  const [activeEffects, setActiveEffects] = useState([]);
  const [pendingEffect, setPendingEffect] = useState(null);
  const [effectQueue, setEffectQueue] = useState([]);
  const [isExecutingEffect, setIsExecutingEffect] = useState(false);

  // Refs para evitar ejecuciones múltiples
  const executedEffectsRef = useRef(new Set());
  const lastPlayedSetRef = useRef(null);

  /**
   * Detecta efecto cuando se juega un set
   * @param {Object} setData - Datos del set jugado
   * @param {string} setData.type - Tipo de detective
   * @param {Array<string>} setData.cards - Cartas del set
   * @param {number} setData.set_index - Índice del set en played_sets
   */
  const detectEffect = useCallback((setData) => {
    const { type, cards, set_index } = setData;
    
    // Evitar detectar el mismo set múltiples veces
    const setKey = `${type}_${set_index}_${cards.join(",")}`;
    if (executedEffectsRef.current.has(setKey)) {
      console.log("🔄 Efecto ya detectado para este set:", setKey);
      return null;
    }

    console.log("🔍 Detectando efecto para:", type, "con cartas:", cards);

    const effect = getDetectiveEffect(type, cards);
    
    if (!effect) {
      console.log("❌ Sin efecto especial para:", type);
      return null;
    }

    // Marcar como ejecutado
    executedEffectsRef.current.add(setKey);
    lastPlayedSetRef.current = setData;

    console.log("✅ Efecto detectado:", effect);

    // Notificar que se activó un efecto
    onEffectActivated({
      type: effect.type,
      detective: type,
      message: effect.message,
      automatic: effect.automatic
    });

    return effect;
  }, [onEffectActivated]);

  /**
   * Ejecuta un efecto automático
   * @param {Object} effect - Configuración del efecto
   */
  const executeAutomaticEffect = useCallback(async (effect) => {
    if (isExecutingEffect) {
      console.log("⏳ Ya hay un efecto en ejecución, encolando...");
      setEffectQueue(prev => [...prev, effect]);
      return;
    }

    setIsExecutingEffect(true);
    console.log("⚡ Ejecutando efecto automático:", effect.type);

    try {
      switch (effect.type) {
        case EFFECT_TYPES.DRAW_EXTRA:
          await executeDrawExtra(effect);
          break;

        case EFFECT_TYPES.PROTECTION:
          await executeProtection(effect);
          break;

        case EFFECT_TYPES.COMBO_DRAW:
          await executeComboDrawEffect(effect);
          break;

        default:
          console.warn("⚠️ Efecto automático no implementado:", effect.type);
      }

      onEffectCompleted({ success: true, effect });
    } catch (error) {
      console.error("❌ Error ejecutando efecto:", error);
      onEffectCompleted({ success: false, effect, error });
    } finally {
      setIsExecutingEffect(false);
    }
  }, [isExecutingEffect, onEffectCompleted, gameId, playerId]);

  /**
   * Prepara un efecto que requiere interacción del usuario
   * @param {Object} effect - Configuración del efecto
   */
  const prepareInteractiveEffect = useCallback((effect) => {
    console.log("👆 Preparando efecto interactivo:", effect.type);
    setPendingEffect({
      ...effect,
      timestamp: Date.now()
    });
  }, []);

  /**
   * Ejecuta un efecto interactivo con los datos del usuario
   * @param {Object} userData - Datos proporcionados por el usuario
   */
  const executeInteractiveEffect = useCallback(async (userData) => {
    if (!pendingEffect) {
      console.warn("⚠️ No hay efecto pendiente para ejecutar");
      return;
    }

    setIsExecutingEffect(true);
    console.log("⚡ Ejecutando efecto interactivo:", pendingEffect.type, "con datos:", userData);

    try {
      switch (pendingEffect.type) {
        case EFFECT_TYPES.REVEAL_SECRET:
          await executeRevealSecret(userData);
          break;

        case EFFECT_TYPES.REQUEST_REVEAL_SECRET:
          await executeRequestRevealSecret(userData);
          break;

        case EFFECT_TYPES.HIDE_SECRET:
          await executeHideSecret(userData);
          break;

        case EFFECT_TYPES.EXCHANGE_DRAFT:
          await executeExchangeDraft(userData);
          break;

        case EFFECT_TYPES.FORCE_DISCARD:
          await executeForceDiscard(userData);
          break;

        default:
          console.warn("⚠️ Efecto interactivo no implementado:", pendingEffect.type);
      }

      onEffectCompleted({ success: true, effect: pendingEffect });
      setPendingEffect(null);
    } catch (error) {
      console.error("❌ Error ejecutando efecto interactivo:", error);
      onEffectCompleted({ success: false, effect: pendingEffect, error });
    } finally {
      setIsExecutingEffect(false);
    }
  }, [pendingEffect, onEffectCompleted, gameId, playerId]);

  /**
   * Cancela un efecto pendiente
   */
  const cancelPendingEffect = useCallback(() => {
    console.log("🚫 Cancelando efecto pendiente");
    setPendingEffect(null);
  }, []);

  // ========== EJECUCIÓN DE EFECTOS ESPECÍFICOS ==========

  /**
   * Efecto: Robar cartas extra (Hercule Poirot)
   */
  const executeDrawExtra = useCallback(async (effect) => {
    console.log(`🎴 Robando ${effect.amount} carta(s) extra...`);
    
    for (let i = 0; i < effect.amount; i++) {
      try {
        await cardService.drawFromDeck({
          gameId,
          playerId
        });
        console.log(`✅ Carta ${i + 1}/${effect.amount} robada`);
      } catch (error) {
        console.error(`❌ Error robando carta ${i + 1}:`, error);
        throw error;
      }
    }
  }, [gameId, playerId]);

  /**
   * Efecto: Protección contra robos (Lady Bundle Brent)
   */
  const executeProtection = useCallback(async (effect) => {
    console.log("🛡️ Activando protección...");
    
    const protectionEffect = {
      type: EFFECT_TYPES.PROTECTION,
      against: effect.against,
      expiresAt: Date.now() + (effect.duration === "this_turn" ? 300000 : Infinity), // 5 minutos por turno
      playerId
    };

    setActiveEffects(prev => [...prev, protectionEffect]);
    console.log("✅ Protección activada hasta:", new Date(protectionEffect.expiresAt));
  }, [playerId]);

  /**
   * Efecto: Combo Tommy & Tuppence
   */
  const executeComboDrawEffect = useCallback(async (effect) => {
    console.log("👫 Ejecutando combo Tommy & Tuppence...");
    
    for (let i = 0; i < effect.amount; i++) {
      try {
        await cardService.drawFromDeck({
          gameId,
          playerId
        });
        console.log(`✅ Carta combo ${i + 1}/${effect.amount} robada`);
      } catch (error) {
        console.error(`❌ Error en combo, carta ${i + 1}:`, error);
        throw error;
      }
    }
  }, [gameId, playerId]);

  /**
   * Efecto: Revelar secreto (Miss Marple / Poirot)
   */
  const executeRevealSecret = useCallback(async (userData) => {
    const { targetPlayerId } = userData;
    console.log("🔍 Revelando secreto de jugador:", targetPlayerId);

    try {
      const response = await secretService.revealSecret({
        gameId,
        playerId: targetPlayerId
      });
      
      console.log("✅ Secreto revelado:", response);
      return response;
    } catch (error) {
      console.error("❌ Error revelando secreto:", error);
      throw error;
    }
  }, [gameId]);

  /**
   * Efecto: Solicitar que oponente revele secreto (Tommy/Tuppence/Bundle/Satterthwaite)
   */
  const executeRequestRevealSecret = useCallback(async (userData) => {
    const { targetPlayerId } = userData;
    console.log("🎭 Solicitando que jugador revele secreto:", targetPlayerId);

    try {
      const response = await secretService.selectTarget({
        game_id: gameId,
        player_id: playerId,
        target_id: targetPlayerId
      });
      
      console.log("✅ Solicitud enviada al jugador:", response);
      return response;
    } catch (error) {
      console.error("❌ Error solicitando revelación:", error);
      throw error;
    }
  }, [gameId, playerId]);

  /**
   * Efecto: Ocultar secreto revelado (Parker Pyne)
   */
  const executeHideSecret = useCallback(async (userData) => {
    const { targetPlayerId, secret } = userData;
    console.log("😊 Parker Pyne ocultando secreto:", secret, "del jugador:", targetPlayerId);

    try {
      const response = await secretService.hide({
        game_id: gameId,
        player_id: targetPlayerId,
        secret: secret
      });
      
      console.log("✅ Secreto ocultado exitosamente:", response);
      return response;
    } catch (error) {
      console.error("❌ Error ocultando secreto:", error);
      throw error;
    }
  }, [gameId]);

  /**
   * Efecto: Intercambiar con draft (Mr Satterthwaite)
   */
  const executeExchangeDraft = useCallback(async (userData) => {
    const { cardsToExchange, draftIndexes } = userData;
    console.log("🔄 Intercambiando cartas:", cardsToExchange, "por draft:", draftIndexes);

    try {
      // Primero descartar las cartas elegidas
      // Luego tomar del draft
      for (const draftIndex of draftIndexes) {
        await cardService.takeFromDraft({
          gameId,
          playerId,
          draftIndex
        });
      }

      console.log("✅ Intercambio completado");
    } catch (error) {
      console.error("❌ Error en intercambio:", error);
      throw error;
    }
  }, [gameId, playerId]);

  /**
   * Efecto: Forzar descarte (Parker Pyne)
   */
  const executeForceDiscard = useCallback(async (userData) => {
    const { targetPlayerId } = userData;
    console.log("🎯 Forzando descarte a jugador:", targetPlayerId);

    try {
      // Aquí llamarías a un endpoint específico para forzar descarte
      // Por ahora, solo log
      console.log("✅ Descarte forzado (pendiente implementación en backend)");
    } catch (error) {
      console.error("❌ Error forzando descarte:", error);
      throw error;
    }
  }, [gameId]);

  // ========== PROCESAMIENTO DE COLA ==========

  /**
   * Procesa el siguiente efecto en la cola
   */
  useEffect(() => {
    if (!isExecutingEffect && effectQueue.length > 0) {
      const [nextEffect, ...remaining] = effectQueue;
      setEffectQueue(remaining);
      executeAutomaticEffect(nextEffect);
    }
  }, [isExecutingEffect, effectQueue, executeAutomaticEffect]);

  /**
   * Limpia efectos expirados
   */
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setActiveEffects(prev => 
        prev.filter(effect => effect.expiresAt > now)
      );
    }, 10000); // Cada 10 segundos

    return () => clearInterval(interval);
  }, []);

  /**
   * Maneja la detección cuando se juega un set
   */
  const handleSetPlayed = useCallback((setData) => {
    const effect = detectEffect(setData);
    
    if (!effect) return;

    // Si el efecto es automático, ejecutarlo
    if (effect.automatic) {
      executeAutomaticEffect(effect);
    } else {
      // Si requiere interacción, mostrarlo al usuario
      prepareInteractiveEffect(effect);
    }
  }, [detectEffect, executeAutomaticEffect, prepareInteractiveEffect]);

  /**
   * Limpia el historial de efectos ejecutados
   */
  const clearExecutedEffects = useCallback(() => {
    executedEffectsRef.current.clear();
    lastPlayedSetRef.current = null;
  }, []);

  /**
   * Verifica si un jugador tiene protección activa
   */
  const checkProtection = useCallback((actionType, targetPlayerId = playerId) => {
    const playerEffects = activeEffects.filter(e => e.playerId === targetPlayerId);
    return hasProtectionAgainst(playerEffects, actionType);
  }, [activeEffects, playerId]);

  return {
    // Estado
    activeEffects,
    pendingEffect,
    isExecutingEffect,
    effectQueue,
    
    // Métodos de detección
    detectEffect,
    handleSetPlayed,
    
    // Métodos de ejecución
    executeInteractiveEffect,
    cancelPendingEffect,
    
    // Utilidades
    checkProtection,
    clearExecutedEffects,
    
    // Info útil
    hasPendingEffect: !!pendingEffect,
    queueLength: effectQueue.length
  };
};

export default useSetEffects;
