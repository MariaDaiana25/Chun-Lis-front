<<<<<<< Updated upstream
import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "../styles/mesa.css";

import { useMesaGame } from "../hooks/useMesaGame.js";
import { useSetEffects } from "../hooks/useSetEffects.js";
import { EFFECT_TYPES } from "../config/detectiveEffects.js";
import TableCenter from "../components/TableCenter.jsx";
import PlayerHand from "../components/mesa/PlayerHand.jsx";
import DraftView from "../components/DraftView.jsx";
import OpponentHud from "../components/mesa/OpponentHud.jsx";
import TurnBadge from "../components/mesa/TurnBadge.jsx";
import EndOverlay from "../components/mesa/EndOverlay.jsx";
import PlayedSets from "../components/mesa/PlayedSets.jsx";
import SecretsManager from "../components/SecretsManager.jsx";
import SecretRevealNotification from "../components/mesa/SecretRevealNotification.jsx";
import RoleInfo from "../components/mesa/RoleInfo.jsx";
import RoleReveal from "../components/mesa/RoleReveal.jsx";
import DetectiveTargetSelector from "../components/DetectiveTargetSelector.jsx";
import secretService from "../services/secretService.js";
import { gameService, handService } from "../services/apiService.js";
import Card from "../components/Card.jsx";
import WSService from "../services/WSService.js";
import DiscardModal from "../components/mesa/DiscardModal.jsx";
import OneMoreSecretModal from "../components/mesa/OneMoreSecretModal.jsx";
import PlayerSelectionModal from "../components/mesa/PlayerSelectionModal.jsx";
import PointSuspicionVoteModal from "../components/PointSuspicionVoteModal.jsx";
import DeadCardFollyModal from "../components/mesa/DeadCardFollyModal.jsx";

export default function Mesa({ gameId: gameIdProp, playerId: playerIdProp }) {
  const { game_id: gUrl, player_id: pUrl, partidaId, jugadorId } = useParams();
  const navigate = useNavigate();

  const firstFinite = (...vals) => {
    for (const v of vals) {
      const n = v == null ? NaN : Number(v);
      if (Number.isFinite(n)) return n;
    }
    return NaN;
  };

  const gameId =
    String(
      gameIdProp ??
        gUrl ??
        partidaId ??
        localStorage.getItem("partida_id") ??
        ""
    ) || "";
  const playerId = firstFinite(
    playerIdProp,
    pUrl,
    jugadorId,
    Number(localStorage.getItem("player_id"))
  );

  if (!gameId || !Number.isFinite(playerId)) {
    return <div style={{ padding: 20 }}>⚠️ Falta gameId o playerId</div>;
  }

  const { state, actions, helpers } = useMesaGame({ gameId, playerId });
  const {
    myHand,
    selected,
    setSelected,
    remainingDeck,
    finished,
    winner,
    currentPlayerName,
    isMyTurn,
    loading,
    error,
    mesaSets,
    draftCards,
    draftLoading,
    draftError,
    mySecrets,
    showTurnEnded,
    myRole,
    murdererInfo,
    accompliceInfo,
    allPlayersSecrets,
    discardVersion,
  } = state;

  const {
    onReponer,
    onDescartar,
    onJugarSet,
    onEndTurn,
    onAddCardSet,
    addSpecificCardToSet, // Nueva función
    refreshPlayedSets,
    refreshTurnInfo,
    setDraftCards,
    loadDraftCards,
    loadAllPlayersSecrets,
    loadSecrets,
    loadCards,
    onJugarEvent, // <--- ¡Asegúrate de que esta línea exista!
    cancelEvent,
  } = actions;
  const { HAND_TARGET, normalizeCards } = helpers;

  // Debug: mostrar estado de cartas y secretos
  useEffect(() => {
    console.log("📊 Estado de Mesa:", {
      myHand: myHand?.length,
      mySecrets: mySecrets?.length,
      myRole,
      murdererInfo,
      accompliceInfo,
      allPlayersSecretsKeys: Object.keys(allPlayersSecrets || {}),
    });
  }, [
    myHand,
    mySecrets,
    myRole,
    murdererInfo,
    accompliceInfo,
    loadAllPlayersSecrets,
  ]);

  // ===== ventana grande de PlayedSets (controlada desde Mesa) =====
  const [showSets, setShowSets] = useState(false);

  //Controla el modal de secretos
  const [showSecretsManager, setShowSecretsManager] = useState(false);

  // Controla la animación de revelación de rol
  const [showRoleReveal, setShowRoleReveal] = useState(false);
  const [roleRevealShown, setRoleRevealShown] = useState(false);

  // Lista de jugadores de la partida (se carga desde el backend)
  const [playersList, setPlayersList] = useState([]);
  // selección de secreto de oponente
  const [selectedOpponentSecret, setSelectedOpponentSecret] = useState(null); // { opponentId, index }

  // Estado simple para desgracia social
  const [inSocialDisgrace, setInSocialDisgrace] = useState(false);
  // Contadores de acciones en desgracia social (se resetean al inicio del turno)
  const [socialDisgraceDrawCount, setSocialDisgraceDrawCount] = useState(0);
  const [socialDisgraceDiscardCount, setSocialDisgraceDiscardCount] =
    useState(0);

  // Estado para la notificación de secreto revelado
  const [revealNotification, setRevealNotification] = useState(null); // { playerName, secret }

  // Estados para victoria por revelar asesino
  const [murdererRevealed, setMurdererRevealed] = useState(false);
  const [murdererName, setMurdererName] = useState(null);
  const [victoryType, setVictoryType] = useState(null);

  // Estados locales para el overlay de finalización
  const [showEndOverlay, setShowEndOverlay] = useState(false);
  const [endGameWinner, setEndGameWinner] = useState(null);
  const [endGameReason, setEndGameReason] = useState(null);

  // ===== EFECTOS DE DETECTIVES =====
  const [showDetectiveSelector, setShowDetectiveSelector] = useState(false);
  const [selectedTargetId, setSelectedTargetId] = useState(null);
  const [detectiveEffectMessage, setDetectiveEffectMessage] = useState("");
  
  // Estado para guardar el jugador objetivo después de seleccionar
  const [targetPlayerForReveal, setTargetPlayerForReveal] = useState(null);
  
  // Estado para guardar solicitudes de revelación pendientes (REQUEST_REVEAL_SECRET detectives)
  const [revealRequestFrom, setRevealRequestFrom] = useState(null); // {requesterId, requesterName, selectedCards}

  // Estados para mensajes flotantes de REQUEST_REVEAL
  const [waitingRevealMessage, setWaitingRevealMessage] = useState(null); // Mensaje para quien envió la solicitud
  const [requestedRevealMessage, setRequestedRevealMessage] = useState(null); // Mensaje para quien recibe la solicitud
  const [satterthwaiteBonus, setSatterthwaiteBonus] = useState(false); // Si se jugó Satterthwaite + Wildcard
  const [goldenSecret, setGoldenSecret] = useState(null); // { playerId, secretIndex } para resaltar con borde dorado
  
  // 🎭 Estado para solicitud de Ariadne Oliver (dueño del set debe revelar secreto)
  const [ariadneRevealRequest, setAriadneRevealRequest] = useState(null); // {requesterId, requesterName, setIndex}

  // 🃏 Estados para Dead Card Folly (paso de cartas entre jugadores)
  const [deadCardFollyPhase, setDeadCardFollyPhase] = useState(null); // null | "direction" | "card_selection"
  const [deadCardFollyDirection, setDeadCardFollyDirection] = useState(null); // "left" | "right"
  const [selectedCardForDeadCardFolly, setSelectedCardForDeadCardFolly] = useState(null); // índice de carta seleccionada

  // ¿Está el modal de votación abierto?
  const [isVoting, setIsVoting] = useState(false);
  // ¿Quién (ID) jugó la carta?
  const [eventOwnerId, setEventOwnerId] = useState(null); 
  // ¿Quién (Nombre) jugó la carta? (para UI)
  const [eventPlayerName, setEventPlayerName] = useState("");
  // ¿Quién (ID) es el sospechoso designado?
  const [suspectId, setSuspectId] = useState(null);
  // ¿Soy yo el sospechoso?
  const [amISuspect, setAmISuspect] = useState(false);
  // ¿Modal para que yo (sospechoso) elija un secreto?
  const [showSecretRevealModal, setShowSecretRevealModal] = useState(false);
  // Mensaje para los que están esperando
  const [waitMessage, setWaitMessage] = useState("");
  // ¿Ya voté en la votación actual?
  const [hasVoted, setHasVoted] = useState(false);
  // Progreso de votación (recibidos / total)
  const [votingProgress, setVotingProgress] = useState(null); // { received, total }


  // Hook para manejar efectos de detectives
  const {
    pendingEffect,
    executeInteractiveEffect,
    cancelPendingEffect
  } = useSetEffects({
    gameId,
    playerId,
    onEffectActivated: (effect) => {
      console.log("🎯 Efecto activado:", effect);
      setDetectiveEffectMessage(effect.message);
      
      // Si es un efecto que requiere seleccionar oponente
      if (effect.type === EFFECT_TYPES.REQUEST_REVEAL_SECRET) {
        setShowDetectiveSelector(true);
      }
    },
    onEffectCompleted: (result) => {
      console.log("✅ Efecto completado:", result);
      setDetectiveEffectMessage("");
      setShowDetectiveSelector(false);
      setSelectedTargetId(null);
      
      // Recargar secretos si fue un efecto de revelación
      if (result.effect?.type === EFFECT_TYPES.REQUEST_REVEAL_SECRET) {
        loadSecrets();
      }
    }
  });
  // Estados para "And then there was one more..." modal flow
  const [showOneMoreSecretModal, setShowOneMoreSecretModal] = useState(false);
  const [showPlayerSelectionModal, setShowPlayerSelectionModal] =
    useState(false);
  // Flag para evitar reabrir el modal mientras procesamos la petición al backend
  const [processingOneMore, setProcessingOneMore] = useState(false);
  const [selectedSecretForOneMore, setSelectedSecretForOneMore] =
    useState(null);
  const [oneMoreSecretsData, setOneMoreSecretsData] = useState(null); // Secretos cargados específicamente para este modal

  function normalizeLabel(label) {
    if (!label) return "?";
    return label
      .replace(/_/g, " ") // reemplaza guiones bajos por espacios
      .replace(/\b\w/g, (c) => c.toUpperCase()) // capitaliza cada palabra
      .trim();
  }

  const normalizedMesaSets = mesaSets.map((set) => ({
    ...set,
    playerName: set.player_name || set.playerName || `Jugador ${set.playerId}`,
    cards: (set.cards || []).map((c) => ({
      id: c.id,
      label: normalizeLabel(c.label || c.name || c.t || c.id || "?"),
    })),
  }));

  // Resetear contadores de desgracia social al inicio del turno
  useEffect(() => {
    if (isMyTurn) {
      setSocialDisgraceDrawCount(0);
      setSocialDisgraceDiscardCount(0);
    }
  }, [isMyTurn]);

  useEffect(() => {
    if (!showSets) return;
    const onKey = (e) => e.key === "Escape" && setShowSets(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSets]);

  // Detectar cuando se juega "And then there was one more..." y abrir el modal de selección
  useEffect(() => {
    console.log(
      "🔍 useEffect OneMoreSecret - pendingCard:",
      state.pendingOneMoreSecretCard,
      "showModal:",
      showOneMoreSecretModal
    );

    const loadAndOpenModal = async () => {
      if (state.pendingOneMoreSecretCard && !showOneMoreSecretModal && !processingOneMore) {
        console.log("✅ Detectada carta One More Secret, cargando secretos...");
        // Cargar secretos directamente desde el endpoint
        try {
          const baseUrl =
            import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
          const response = await fetch(
            `${baseUrl}/player/game/${encodeURIComponent(gameId)}/players`
          );
          const playersData = await response.json();

          console.log("📊 Datos crudos del endpoint /players:", playersData);

          const secretsMap = {};
          for (const playerData of playersData) {
            const pid = playerData.id;
            console.log(
              `🔍 Procesando jugador ${pid} (${playerData.name}):`,
              playerData.secrets
            );

            const secrets = (playerData.secrets || []).map(
              (s) => s.type || s.value
            );
            const revealedIndexes = (playerData.secrets || [])
              .map((s, idx) => {
                const isRevealed = s.revealed || s.is_revealed;
                console.log(
                  `  Secreto[${idx}]: ${
                    s.type || s.value
                  }, revealed=${isRevealed}`
                );
                return isRevealed ? idx : -1;
              })
              .filter((idx) => idx !== -1);

            secretsMap[pid] = { secrets, revealedIndexes };
            console.log(
              `✅ Jugador ${pid}: ${revealedIndexes.length} secretos revelados en índices:`,
              revealedIndexes
            );
          }

          console.log("Secretos cargados para modal:", secretsMap);
          setOneMoreSecretsData(secretsMap);
          setShowOneMoreSecretModal(true);
        } catch (error) {
          console.error("Error cargando secretos para modal:", error);
        }
      }
    };

    loadAndOpenModal();
  }, [state.pendingOneMoreSecretCard, gameId, showOneMoreSecretModal]);

  // Función para cargar lista de jugadores (useCallback para poder usarla en handlers de WebSocket)
  const loadPlayers = useCallback(async () => {
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
      const res = await fetch(
        `${baseUrl}/player/game/${encodeURIComponent(gameId)}/players`,
        {
          headers: { "X-Player-Id": String(playerId) },
        }
      );
      if (!res.ok) {
        setPlayersList([]);
        return;
      }
      const data = await res.json();
      setPlayersList(Array.isArray(data) ? data : []);
    } catch (e) {
      console.warn("No se pudieron cargar players:", e);
      setPlayersList([]);
    }
  }, [gameId, playerId]);

  // Función para recargar TODOS los secretos (propios + rivales) en tiempo real
  const reloadAllSecrets = useCallback(async () => {
    console.log("🔄 Recargando todos los secretos...");
    
    // Recargar secretos propios
    await loadSecrets();
    
    // Recargar lista de jugadores para actualizar contadores
    await loadPlayers();
    
    // Si el jugador es asesino o cómplice, recargar secretos de todos
    if (myRole === "murderer" || myRole === "accomplice") {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
      try {
        const res = await fetch(
          `${baseUrl}/player/game/${encodeURIComponent(gameId)}/players`,
          {
            headers: { "X-Player-Id": String(playerId) },
          }
        );
        if (res.ok) {
          const players = await res.json();
          await loadAllPlayersSecrets(players, true); // force reload
        }
      } catch (e) {
        console.warn("No se pudieron recargar secretos de todos los jugadores:", e);
      }
    }
    
    console.log("✅ Todos los secretos recargados");
  }, [gameId, playerId, myRole, loadSecrets, loadPlayers, loadAllPlayersSecrets]);

  // Cargar lista de jugadores y refrescar periódicamente
  useEffect(() => {
    if (!gameId) return;
    
    loadPlayers();
    // Aumentar intervalo a 10 segundos para reducir carga
    const id = setInterval(loadPlayers, 10000);
    return () => {
      clearInterval(id);
    };
  }, [gameId, loadPlayers]);

  // Cargar secretos de todos los jugadores solo UNA VEZ cuando se detecta el rol
  useEffect(() => {
    if (
      (myRole === "murderer" || myRole === "accomplice") &&
      playersList.length > 0
    ) {
      console.log("🔍 Cargando secretos de todos los jugadores (única vez)");
      loadAllPlayersSecrets(playersList);
    }
    // Solo depende de myRole - se ejecuta una vez cuando el rol cambia de null a murderer/accomplice
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myRole, playersList]);

  // Mostrar animación de revelación de rol cuando se carga la información
  useEffect(() => {
    // Verificar localStorage para no mostrar si ya se mostró antes
    const revealKey = `role_reveal_shown_${gameId}_${playerId}`;
    const alreadyShown = localStorage.getItem(revealKey);

    console.log("🎬 Verificando animación de revelación:", {
      myRole,
      murdererInfo,
      accompliceInfo,
      alreadyShown,
      roleRevealShown,
    });

    if (alreadyShown || roleRevealShown) {
      return;
    }

    if (myRole && (myRole === "murderer" || myRole === "accomplice")) {
      // Mostrar animación siempre que tengamos el rol
      // El componente RoleReveal manejará si mostrar o no la fase del compañero
      console.log("✅ Mostrando animación de revelación!");
      setShowRoleReveal(true);
      setRoleRevealShown(true);
      localStorage.setItem(revealKey, "true");
    }
    // Ahora depende también de murdererInfo y accompliceInfo para reaccionar cuando lleguen
  }, [myRole, murdererInfo, accompliceInfo, gameId, playerId, roleRevealShown]);

  // Conectar WebSocket y escuchar eventos de secretos revelados
  useEffect(() => {
    if (!gameId) return;

    WSService.connect(gameId);

    // Escuchar evento de secreto revelado
    const handleSecretRevealed = (data) => {
      // NO mostrar mensaje si viene de Point your Suspicions (ya se maneja en completed)
      // Detectamos esto si suspectId está activo (indica que viene de PYS)
      if (suspectId) {
        console.log("🎯 Secreto revelado desde Point your Suspicions - mensaje ya mostrado");
        // Solo limpiar el suspectId para resetear estado
        setTimeout(() => {
          setSuspectId(null);
        }, 2000);
        
        // Actualizar índices revelados si soy yo
        if (String(data.target_player_id) === String(playerId)) {
          setMyRevealedSecretIndexes((prev) => {
            if (!prev.includes(data.secret_index)) {
              return [...prev, data.secret_index];
            }
            return prev;
          });
        }
        
        // No mostrar mensaje duplicado
        return;
      }
      
      // Mostrar mensaje de revelación con el nombre del jugador (solo para otros casos)
      const revealer = playersList.find(p => String(p.id) === String(data.target_player_id));
      const revealerName = revealer?.name || `Jugador ${data.target_player_id}`;
      
      // Mostrar mensaje de confirmación brevemente
      setWaitingRevealMessage(`${revealerName} ha revelado un secreto`);
      
      // Limpiar mensaje después de 3 segundos
      setTimeout(() => {
        setWaitingRevealMessage(null);
      }, 5000);
      
      // Si había bonus de Satterthwaite + Wildcard activo, mostrar mensaje
      if (satterthwaiteBonus) {
        console.log("🎭 Mostrando mensaje de bonus de Satterthwaite + Wildcard");
        setWaitingRevealMessage("Puedes robarle el secreto revelado");
        
        // Guardar el secreto para resaltarlo con borde dorado
        setGoldenSecret({
          playerId: data.target_player_id,
          secretIndex: data.secret_index
        });
        
        // Limpiar el bonus después de 7 segundos
        setTimeout(() => {
          setWaitingRevealMessage(null);
          setSatterthwaiteBonus(false);
          setGoldenSecret(null); // También limpiar el resaltado
        }, 7000);
      }
      
      // Si el secreto revelado pertenece al jugador actual, actualizar myRevealedSecretIndexes
      // Usar target_player_id que es quien tiene el secreto revelado
      if (String(data.target_player_id) === String(playerId)) {
        setMyRevealedSecretIndexes((prev) => {
          if (data.secret_index !== null && data.secret_index !== undefined) {
            if (!prev.includes(data.secret_index)) {
              console.log(
                `✅ Agregando índice ${data.secret_index} a mis secretos revelados`
              );
              return [...prev, data.secret_index];
            }
          }
          return prev;
        });
      }

      // Actualizar la lista de jugadores para reflejar el cambio
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (String(p.id) === String(data.target_player_id)) {
            // Actualizar el jugador cuyo secreto fue revelado
            const updatedPlayer = { ...p };

            // Asegurar que existe el array de secrets
            if (!Array.isArray(updatedPlayer.secrets)) {
              // Si no existe, crear un array basado en secretsCount
              const count = updatedPlayer.secretsCount || 3;
              updatedPlayer.secrets = Array.from(
                { length: count },
                (_, idx) => ({
                  revealed: false,
                  value: null,
                })
              );
            }

            // Marcar el secreto en el índice como revelado
            if (data.secret_index !== null && data.secret_index !== undefined) {
              updatedPlayer.secrets = updatedPlayer.secrets.map(
                (secret, idx) => {
                  if (idx === data.secret_index) {
                    // Crear un objeto con el secreto revelado
                    return {
                      revealed: true,
                      is_revealed: true,
                      visible: true,
                      status: "revealed",
                      type: data.secret,
                      value: data.secret,
                      code: data.secret,
                      name: data.secret,
                    };
                  }
                  return secret;
                }
              );
            }

            return updatedPlayer;
          }
          return p;
        });
      });

      // Forzar recarga de jugadores desde el backend para sincronizar
      setTimeout(async () => {
        try {
          const baseUrl =
            import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
          const res = await fetch(
            `${baseUrl}/player/game/${encodeURIComponent(gameId)}/players`,
            {
              headers: { "X-Player-Id": String(playerId) },
            }
          );
          if (res.ok) {
            const data = await res.json();
            setPlayersList(Array.isArray(data) ? data : []);
          }
        } catch (e) {
          // Silently fail
        }
      }, 500);

      // Detectar si es cómplice
      const isAccomplice =
        data.secret &&
        (data.secret.toLowerCase().includes("accomplice") ||
          data.secret === "You're the Accomplice!" ||
          data.secret === "You're the Accomplice!!");

      // Detectar si es el asesino
      const isMurderer = data.secret === "You're the Murderer!!";

      // Si es el asesino, manejar como revelación de asesino
      if (isMurderer) {
        console.log("🔴 DETECTADO ASESINO EN secret_revealed - Manejando como murderer_revealed");
        
        setMurdererRevealed(true);
        setMurdererName(data.revealer_name || data.player_name);

        // Mostrar notificación especial de asesino
        setRevealNotification({
          playerName: data.revealer_name || data.player_name,
          secret: "You're the Murderer!!",
          isMurderer: true,
        });

        // Esperar 5 segundos para que se vea la animación, luego llamar al endpoint de finalización
        setTimeout(async () => {
          try {
            console.log("🔴 LLAMANDO A FINISH-GAME (desde secret_revealed)");
            const baseUrl =
              import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
            await fetch(
              `${baseUrl}/game/${gameId}/finish-game`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-Player-Id": String(playerId),
                },
              }
            );
          } catch (error) {
            console.error("🔴 ERROR EN FINISH-GAME:", error);
          }
        }, 5000);
        
        return; // No mostrar la notificación genérica
      }

      // Mostrar notificación visual con animación para secretos normales
      setRevealNotification({
        playerName: data.revealer_name || data.player_name, // Backend envía revealer_name
        secret: data.secret,
        isAccomplice: isAccomplice,
      });
    };

    // Escuchar evento de asesino revelado
    const handleMurdererRevealed = async (data) => {
      console.log("🔴 EVENTO MURDERER_REVEALED RECIBIDO:", data);
      setMurdererRevealed(true);
      setMurdererName(data.player_name);

      // Si el secreto revelado pertenece al jugador actual, actualizar myRevealedSecretIndexes
      if (String(data.player_id) === String(playerId)) {
        setMyRevealedSecretIndexes((prev) => {
          if (data.secret_index !== null && data.secret_index !== undefined) {
            if (!prev.includes(data.secret_index)) {
              console.log(
                `✅ Agregando índice ${data.secret_index} a mis secretos revelados (asesino)`
              );
              return [...prev, data.secret_index];
            }
          }
          return prev;
        });
      }

      // Actualizar el jugador en la lista para mostrar el secreto revelado
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (String(p.id) === String(data.player_id)) {
            const updatedPlayer = { ...p };

            if (!Array.isArray(updatedPlayer.secrets)) {
              const count = updatedPlayer.secretsCount || 3;
              updatedPlayer.secrets = Array.from(
                { length: count },
                (_, idx) => ({
                  revealed: false,
                  value: null,
                })
              );
            }

            if (data.secret_index !== null && data.secret_index !== undefined) {
              updatedPlayer.secrets = updatedPlayer.secrets.map(
                (secret, idx) => {
                  if (idx === data.secret_index) {
                    return {
                      revealed: true,
                      is_revealed: true,
                      visible: true,
                      status: "revealed",
                      type: data.secret,
                      value: data.secret,
                      code: data.secret,
                      name: data.secret,
                    };
                  }
                  return secret;
                }
              );
            }

            return updatedPlayer;
          }
          return p;
        });
      });

      // Mostrar notificación especial
      console.log("🔴 MOSTRANDO NOTIFICACIÓN DE ASESINO");
      setRevealNotification({
        playerName: data.player_name,
        secret: "You're the Murderer!!",
        isMurderer: true,
      });

      // Esperar 5 segundos para que se vea la animación, luego llamar al endpoint de finalización
      setTimeout(async () => {
        try {
          console.log("🔴 LLAMANDO A FINISH-GAME");
          const baseUrl =
            import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
          const response = await fetch(
            `${baseUrl}/game/${gameId}/finish-game`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Player-Id": String(playerId),
              },
            }
          );

          // El evento game_finished llegará por WebSocket
        } catch (error) {
          console.error("🔴 ERROR EN FINISH-GAME:", error);
        }
      }, 5000);
    };

    // Escuchar evento de juego finalizado
    const handleGameFinished = (data) => {
      // Actualizar estados locales para el overlay
      setShowEndOverlay(true);
      setEndGameWinner(data.winner || null);
      setEndGameReason(data.reason);

      // Limpiar estados temporales
      setMurdererRevealed(false);
      setRevealNotification(null);
    };

    // Escuchar evento de fin de turno
    const handleTurnEnded = async (data) => {
      console.log("🔄 Evento turn_ended recibido:", data);
      
      // Actualizar información del turno actual
      await refreshTurnInfo();
      
      // Recargar los sets jugados para todos los jugadores
      await refreshPlayedSets();
      
      // Recargar el draft para sincronizar
      await loadDraftCards();
      
      // Recargar la mano del jugador para sincronizar
      await loadCards();
      
      // Recargar secretos (propios y rivales)
      await reloadAllSecrets();
      
      // Mostrar notificación visual si el jugador actual terminó su turno
      if (data.previous_player && String(data.previous_player) === localStorage.getItem("player_name")) {
        setShowTurnEnded(true);
        setTimeout(() => setShowTurnEnded(false), 2500);
      }
      
      // Mostrar notificación para todos de quién es el turno actual
      if (data.current_player) {
        console.log(`🎯 Turno actual: ${data.current_player}`);
      }
    };

    // Escuchar actualizaciones del draft por WebSocket
    const handleDraftUpdated = async (data) => {
      console.log("📦 Draft actualizado:", data);
      if (data.draft) {
        const normalized = normalizeCards(data.draft);
        setDraftCards(normalized);
      } else {
        // Si no viene el draft en el evento, recargarlo
        await loadDraftCards();
      }
    };

    // Escuchar actualizaciones de sets jugados por WebSocket
    const handleSetUpdated = async (data) => {
      console.log("🎴 Set actualizado/jugado:", data);
      await refreshPlayedSets();
      // También recargar la mano por si cambió
      await loadCards();
      // Recargar secretos por si cambiaron con el set
      await reloadAllSecrets();
    };

    // Escuchar cuando se roba un set
    const handleSetStolen = async (data) => {
      console.log("🎭 Set robado:", data);
      await refreshPlayedSets();
      // Recargar la mano por si cambió
      await loadCards();
      // Recargar secretos por si cambiaron con el robo
      await reloadAllSecrets();
    };

    // Escuchar cuando se descartan cartas
    const handleDiscardCards = async (data) => {
      console.log("🗑️ Cartas descartadas:", data);
      // Incrementar discardVersion para que TableCenter recargue las cartas descartadas
      setDiscardVersion((v) => v + 1);
      // Recargar la mano por si cambió
      await loadCards();
      // Recargar secretos por si se descartaron cartas especiales
      await reloadAllSecrets();
    };

    const handleLoadSecrets = async (data) => {
      console.log("🔐 Actualización de secretos (robo/cambio):", data);
      
      // Usar la función centralizada para recargar todos los secretos
      await reloadAllSecrets();
    };

    // Escuchar solicitud de revelación de detective
    const handleDetectiveRevealRequested = (data) => {
      console.log("🕵️ Solicitud de revelación recibida:", data);
      
      // Si el jugador actual es el objetivo, guardar la solicitud y mostrar mensaje
      if (data.target_id === playerId) {
        setRevealRequestFrom({
          requesterId: data.requester_id,
          requesterName: data.requester_name
        });
        setRequestedRevealMessage(`${data.requester_name} te ha solicitado que reveles un secreto`);
        console.log(`${data.requester_name} te ha solicitado que reveles un secreto`);
      }
      
      // Mostrar mensaje a todos los jugadores
      console.log(`${data.message}`);
    };

    // 🎭 Manejar solicitud de revelación de Ariadne Oliver
    const handleAriadneRevealRequest = (data) => {
      console.log("WebSocket ARIADNE REVEAL REQUEST recibido:", data);
      console.log("Mi player ID:", playerId);
      console.log("Player ID del evento:", data.player_id);
      console.log("¿Soy yo?", data.player_id === playerId);
      
      // Si soy el dueño del set al que se agregó Ariadne
      if (data.player_id === playerId) {
        console.log("SOY EL DUEÑO DEL SET - Guardando ariadneRevealRequest");
        const requestData = {
          requesterId: data.requester_id,
          requesterName: data.requester_name,
          setIndex: data.set_index,
          message: data.message
        };
        console.log("Datos del request:", requestData);
        setAriadneRevealRequest(requestData);
        console.log(`${data.requester_name} agregó Ariadne Oliver a tu set. Debes revelar un secreto.`);
      } else {
        console.log("NO SOY EL DUEÑO DEL SET");
      }
      
      // Refrescar sets para mostrar Ariadne agregada
      console.log("🎭 Refrescando sets jugados...");
      refreshPlayedSets();
    };

    // Escuchar evento de desgracia social
    const handleSocialDisgrace = async (data) => {
      console.log("🎭 Desgracia social detectada:", data);
      
      // Si es el jugador actual, activar el estado
      if (data?.player_name) {
        const currentPlayer = playersList.find((p) => p.id === playerId);
        if (currentPlayer?.name === data.player_name) {
          setInSocialDisgrace(true);
        }
      }
      
      // Actualizar el jugador en la lista (optimistic update)
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (p.name === data.player_name || String(p.id) === String(data.player_id)) {
            return { ...p, is_in_social_disgrace: true };
          }
          return p;
        });
      });
      
      // Recargar lista completa desde el servidor para sincronizar
      await loadPlayers();
      
      // Mostrar notificación visual
      setRevealNotification({
        playerName: data.player_name,
        secret: "Social Disgrace",
        isSocialDisgrace: true,
      });

      // Esperar 5 segundos para mostrar la animación antes de verificar victoria
      setTimeout(async () => {
        try {
          const baseUrl =
            import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
          
          // Llamar al endpoint finish-game para que el backend verifique las condiciones
          await fetch(
            `${baseUrl}/game/${gameId}/finish-game`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Player-Id": String(playerId),
              },
            }
          );
          // Si hay victoria, el evento game_finished llegará por WebSocket
        } catch (error) {
          console.error("Error verificando condición de victoria:", error);
        }
      }, 5000);
      
      // Recargar jugadores para actualizar UI
      if (data?.player_name) {
        loadPlayers();
      }
    };

    const handleRemovedSocialDisgrace = (data) => {
      console.log("😊 Jugador salió de desgracia social:", data);
      if (data?.player_name) {
        const currentPlayer = playersList.find((p) => p.id === playerId);
        if (currentPlayer?.name === data.player_name) {
          setInSocialDisgrace(false);
        }
        loadPlayers();
      }
    };

    const handleSecretMoved = async (data) => {
      console.log(
        "Secreto movido - data completa:",
        JSON.stringify(data, null, 2)
      );

      // Usar la función centralizada para recargar todos los secretos
      await reloadAllSecrets();
      
      console.log("✅ Actualización completa de secretos");
    };

    const handleDeadCardFollySelectionStarted = (data) => {
      console.log("💀💀💀 Dead Card Folly - Selección iniciada (broadcast directo):", data);
      console.log("💀 Direction recibida:", data.direction);
      console.log("💀 Player name:", data.player_name);
      console.log("💀 Message:", data.message);
      
      // Guardar la dirección
      const direction = data.direction;
      if (direction) {
        setDeadCardFollyDirection(direction);
        console.log("💀 Dirección guardada:", direction);
      }
      
      // Activar fase de selección de carta para TODOS los jugadores
      setDeadCardFollyPhase("card_selection");
      console.log("💀 Fase activada: card_selection");
      
      // Mostrar mensaje informativo
      const directionText = direction === "left" ? "izquierda" : "derecha";
      setWaitingRevealMessage(`${data.player_name} jugó Dead Card Folly. Todos deben pasar una carta a la ${directionText}`);
      
      setTimeout(() => {
        setWaitingRevealMessage(null);
      }, 5000);
    };

    const handleDeadCardFollyCompleted = async (data) => {
      console.log("💀✅ Dead Card Folly completado - Recargando manos:", data);
      
      // Cerrar el modal si estaba abierto
      setDeadCardFollyPhase(null);
      setSelectedCardForDeadCardFolly(null);
      
      // Recargar las cartas de la mano
      await loadCards();
      
      // Mostrar mensaje de confirmación
      const directionText = data.direction === "left" ? "izquierda" : "derecha";
      setWaitingRevealMessage(`Cartas intercambiadas hacia la ${directionText}`);
      
      setTimeout(() => {
        setWaitingRevealMessage(null);
      }, 3000);
    };

    const handleEventPlayed = async (data) => {
      console.log("🎴 Evento jugado - DATA COMPLETA:", JSON.stringify(data, null, 2));
      console.log("🎴 event_card_name:", data.event_card_name);
      console.log("🎴 effect:", data.effect);
      console.log("🎴 effect.phase:", data.effect?.phase);

      // Si es "And then there was one more...", recargar secretos
      if (data.event_card_name === "And then there was one more...") {
        await handleSecretMoved(data);
      }

        const cardName = data.event_card_name;
      // Normalizar: algunos broadcasts usan 'effect' y otros 'effect_applied'
      const effect = data.effect || data.effect_applied || {};
      const phase = effect?.phase;

      if (cardName === "Point your Suspicions") {
        // Guardamos quién inició el evento
        // Intentamos leer player info desde distintos campos según el servidor
        const ownerId = data.player_id ?? data.playerId ?? effect?.player_id ?? effect?.playerId;
        const ownerName = data.player_name ?? data.playerName ?? effect?.player_name ?? effect?.playerName ?? "";
        console.log(`GUARDANDO 'eventOwnerId' para la Fase 4: ${ownerId}`);
        setEventOwnerId(ownerId);
        setEventPlayerName(ownerName);

      }
      // Aquí se pueden agregar handlers para otros eventos específicos si es necesario

      // 💀 Dead Card Folly - Fase de selección de dirección
      if (data.event_card_name === "Dead Card Folly" && data.effect?.phase === "selecting_cards") {
        console.log("💀 Dead Card Folly - Fase de selección de cartas iniciada");
        console.log("Dirección:", data.effect?.direction);
        
        // Guardar la dirección que eligió el jugador activo
        const direction = data.effect?.direction;
        if (direction) {
          setDeadCardFollyDirection(direction);
        }
        
        // Mostrar el modal de selección de carta para TODOS los jugadores
        setDeadCardFollyPhase("card_selection");
        
        // Mostrar mensaje informativo
        const directionText = direction === "left" ? "izquierda" : "derecha";
        setWaitingRevealMessage(`${data.player_name} jugó Dead Card Folly. Todos deben pasar una carta a la ${directionText}`);
        
        setTimeout(() => {
          setWaitingRevealMessage(null);
        }, 5000);
      }

      // 💀 Dead Card Folly - Esperando selecciones
      if (data.event_card_name === "Dead Card Folly" && data.effect?.phase === "waiting_for_selections") {
        console.log("💀 Dead Card Folly - Esperando selecciones de otros jugadores");
        
        // Actualizar mensaje de espera
        const playersSelected = data.effect?.players_selected || 0;
        const totalPlayers = data.effect?.total_players || 0;
        
        setWaitingRevealMessage(`Esperando selecciones (${playersSelected}/${totalPlayers})`);
      }

      // 💀 Dead Card Folly - Fase de intercambio completado
      if (data.event_card_name === "Dead Card Folly" && data.effect?.phase === "card_swap") {
        console.log("💀 Dead Card Folly - Intercambio de cartas completado");
        
        // Limpiar estados
        setDeadCardFollyPhase(null);
        setDeadCardFollyDirection(null);
        setSelectedCardForDeadCardFolly(null);
        
        // Recargar mano de todos
        await loadCards(true);
        
        // Mostrar mensaje de éxito
        setWaitingRevealMessage("✅ Todas las cartas han sido intercambiadas correctamente");
        
        setTimeout(() => {
          setWaitingRevealMessage(null);
        }, 3000);
      }

      // Aquí se pueden agregar handlers para otros eventos específicos si es necesario
    };

    const handleSecretHidden = async (data) => {
      console.log("🔒 Secreto ocultado por Parker Pyne:", data);
      
      // Mostrar notificación a todos los jugadores
      const message = `${data.player_name} jugó Parker Pyne y ocultó un secreto de ${data.target_player_name}`;
      setWaitingRevealMessage(message);
      
      // Limpiar el mensaje después de 4 segundos
      setTimeout(() => {
        setWaitingRevealMessage(null);
      }, 4000);
      
      // Actualizar la lista de jugadores para ocultar el secreto
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (String(p.id) === String(data.target_player_id)) {
            const updatedPlayer = { ...p };

            // Asegurar que existe el array de secrets
            if (Array.isArray(updatedPlayer.secrets)) {
              updatedPlayer.secrets = updatedPlayer.secrets.map((secret, idx) => {
                if (idx === data.secret_index) {
                  // Ocultar el secreto
                  return {
                    revealed: false,
                    is_revealed: false,
                    visible: false,
                    status: "hidden",
                    type: null,
                    value: null,
                  };
                }
                return secret;
              });
            }

            return updatedPlayer;
          }
          return p;
        });
      });

      // Si el secreto ocultado pertenece al jugador actual, actualizar myRevealedSecretIndexes
      if (String(data.target_player_id) === String(playerId)) {
        setMyRevealedSecretIndexes((prev) => {
          return prev.filter(idx => idx !== data.secret_index);
        });
      }

      console.log("✅ Secreto ocultado correctamente - actualización de estado completa");
    };

    // ========== POINT YOUR SUSPICIONS - ESTILO DEAD CARD FOLLY ==========
    const handlePointYourSuspicionsVotingStarted = (data) => {
      console.log("🎯 Point your Suspicions - Votación iniciada:", data);
      console.log("🎯 Jugador que jugó la carta:", data.card_player_id);
      console.log("🎯 Jugadores disponibles:", data.available_players);
      
      // Activar modal de votación para TODOS los jugadores
      setIsVoting(true);
      setSuspectId(null);
      setShowSecretRevealModal(false);
      
      // Mostrar mensaje informativo
      setWaitingRevealMessage(`${data.player_name} jugó Point your Suspicions. Todos deben votar por un sospechoso`);
      
      setTimeout(() => {
        setWaitingRevealMessage(null);
      }, 5000);
    };

    const handlePointYourSuspicionsCompleted = async (data) => {
      console.log("🎯✅ Point your Suspicions completado:", data);
      const designatedSuspectId = data.suspect_id.toString();
      const suspectName = data.suspect_name || `Jugador ${designatedSuspectId}`;
      
      // Cerrar modal de votación
      setIsVoting(false);
      setSuspectId(designatedSuspectId);
      
      if (designatedSuspectId === playerId) {
        // ¡Soy el sospechoso! - Abrir modal de secretos
        console.log("🎯 ¡Soy el sospechoso!");
        setShowSecretRevealModal(true);
      } else {
        // No soy el sospechoso, solo espero
        console.log("🎯 Esperando que el sospechoso revele...");
        setWaitingRevealMessage(`Esperando que ${suspectName} revele un secreto...`);
      }
    };
    
    // --- MANEJADOR DE REVELACIÓN (SOSPECHOSO -> OWNER) ---
    const handleSubmitReveal = (message) => {
      // ¿Esta revelación es para mí? (¿Soy yo el Event Owner?)
      if (message.target_player_id === playerId && eventOwnerId === playerId) {
        console.log(`Recibida elección de secreto de ${message.suspect_id}`);
        // El Event Owner hace la llamada final a la API
        actions.handleEventReveal(message.suspect_id, message.secret_index);
      }
    };

    WSService.on("secret_revealed", handleSecretRevealed);
    WSService.on("secret_hidden", handleSecretHidden);
    WSService.on("murderer_revealed", handleMurdererRevealed);
    WSService.on("detective_reveal_requested", handleDetectiveRevealRequested);
    WSService.on("ariadne_reveal_request", handleAriadneRevealRequest);
    WSService.on("social_disgrace", handleSocialDisgrace);
    WSService.on("removed_social_disgrace", handleRemovedSocialDisgrace);
    WSService.on("game_finished", handleGameFinished);
    WSService.on("turn_ended", handleTurnEnded);
    WSService.on("draft_updated", handleDraftUpdated);
    WSService.on("set_played", handleSetUpdated);
    WSService.on("set_added_to", handleSetUpdated);
    WSService.on("set_added_by_ariadne", handleSetUpdated);
    WSService.on("set_stolen", handleSetStolen);
    WSService.on("discard_cards", handleDiscardCards);
    WSService.on("player_update", handleLoadSecrets);
    WSService.on("event_played", handleEventPlayed);
    WSService.on("dead_card_folly_selection_started", handleDeadCardFollySelectionStarted);
    WSService.on("dead_card_folly_completed", handleDeadCardFollyCompleted);
    WSService.on("point_your_suspicions_voting_started", handlePointYourSuspicionsVotingStarted);
    WSService.on("point_your_suspicions_completed", handlePointYourSuspicionsCompleted);
    WSService.on("submit_reveal", handleSubmitReveal);   // ¡Nuevo listener!

    // Cleanup
    return () => {
      WSService.off("secret_revealed", handleSecretRevealed);
      WSService.off("secret_hidden", handleSecretHidden);
      WSService.off("murderer_revealed", handleMurdererRevealed);
      WSService.off("detective_reveal_requested", handleDetectiveRevealRequested);
      WSService.off("ariadne_reveal_request", handleAriadneRevealRequest);
      WSService.off("social_disgrace", handleSocialDisgrace);
      WSService.off("removed_social_disgrace", handleRemovedSocialDisgrace);
      WSService.off("game_finished", handleGameFinished);
      WSService.off("turn_ended", handleTurnEnded);
      WSService.off("draft_updated", handleDraftUpdated);
      WSService.off("set_played", handleSetUpdated);
      WSService.off("set_added_to", handleSetUpdated);
      WSService.off("set_added_by_ariadne", handleSetUpdated);
      WSService.off("set_stolen", handleSetStolen);
      WSService.off("discard_cards", handleDiscardCards);
      WSService.off("player_update", handleLoadSecrets);
      WSService.off("event_played", handleEventPlayed);
      WSService.off("dead_card_folly_selection_started", handleDeadCardFollySelectionStarted);
      WSService.off("dead_card_folly_completed", handleDeadCardFollyCompleted);
      WSService.off("point_your_suspicions_voting_started", handlePointYourSuspicionsVotingStarted);
      WSService.off("point_your_suspicions_completed", handlePointYourSuspicionsCompleted);
      WSService.off("submit_reveal", handleSubmitReveal);
    };
  }, [gameId, playerId, refreshPlayedSets, refreshTurnInfo, loadDraftCards, loadCards, loadSecrets,
    loadAllPlayersSecrets, loadPlayers, reloadAllSecrets, myRole, setDraftCards, normalizeCards, eventOwnerId, actions, isVoting]);



  const handleVoteSubmit = async (votedPlayerId) => {
    console.log(`🗳️ Enviando mi voto por ${votedPlayerId}...`);
    
    try {
      const resp = await actions.submitEventVote(votedPlayerId);
      if (resp) {
        console.log("🗳️ Voto enviado exitosamente");
        setIsVoting(false); // Cerrar modal de votación
        setWaitingRevealMessage("Voto enviado. Esperando a los demás jugadores...");
      }
    } catch (err) {
      console.error("Error al enviar voto:", err);
      setError(err?.message || "Error al enviar el voto.");
    }
  };

  // Esta función la llama mi modal de secretos CUANDO YO REVELO
  const handleSecretRevealSubmit = (secretIndex) => {
    if (!eventOwnerId || !amISuspect) {
      console.error("No se puede revelar, no soy el sospechoso o no hay owner");
      return;
    }
    
    console.log(`Enviando mi secreto (índice ${secretIndex}) al owner ${eventOwnerId}`);
    
    // Enviar mi elección al "Event Owner"
    WSService.send(gameId, {
      type: "submit_reveal",
      target_player_id: eventOwnerId, // A quién va dirigido
      suspect_id: playerId,           // Quién soy yo (el sospechoso)
      secret_index: secretIndex       // Qué secreto elegí
    });

    setShowSecretRevealModal(false); // Cierro mi modal
    setWaitMessage("Secreto enviado. Finalizando evento...");
  };

  const toggle = (uid) =>
    setSelected((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );

  const needToFull = Math.max(0, HAND_TARGET - myHand.length);
  
  // ============================================
  // 🎯 FLUJO POIROT/MISS MARPLE
  // ============================================
  
  // Estado para guardar el secreto a revelar después de jugar el set
  const [secretToRevealAfterSet, setSecretToRevealAfterSet] = useState(null);
  
  // Estado para Parker Pyne: secreto revelado a ocultar
  const [secretToHideAfterSet, setSecretToHideAfterSet] = useState(null); // { opponentId, secret, index }
  
  // Estado para trackear carta detective pendiente de agregar a un set
  const [pendingDetectiveCard, setPendingDetectiveCard] = useState(null); 
  // { setId, cardId, cardLabel }
  
  // Estado para trackear cuando se acaba de agregar una carta REQUEST_REVEAL a un set
  const [justAddedRequestRevealCard, setJustAddedRequestRevealCard] = useState(null);
  // { setId, cardName, targetPlayerId }

  // Detectar si las cartas seleccionadas son Poirot o Miss Marple
  const selectedCardsTypes = useMemo(() => {
    return selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer)
      .map((c) => c.t);
  }, [selected, myHand]);

  // Detectar detectives que requieren selección de oponente
  const isRequestRevealDetectiveSet = useMemo(() => {
    const cardTypes = selectedCardsTypes;
    
    if (cardTypes.length < 2) return { isSet: false, detective: null, hasBoth: false };
    
    // Detectives que solicitan que el rival revele su secreto
    const requestRevealDetectives = [
      "Tommy Beresford",
      "Tuppence Beresford",
      "Lady Eileen 'Bundle' Brent",
      "Mr Satterthwaite"
    ];
    
    // Filtrar comodines y verificar tipo
    const nonWildcards = cardTypes.filter(card => card !== "Harley Quin Wildcard");
    if (nonWildcards.length === 0) return { isSet: false, detective: null, hasBoth: false };
    
    // Caso especial: Tommy + Tuppence juntos
    const hasTommy = nonWildcards.includes("Tommy Beresford");
    const hasTuppence = nonWildcards.includes("Tuppence Beresford");
    const hasBothBeresford = hasTommy && hasTuppence;
    
    if (hasBothBeresford) {
      // Tommy + Tuppence es un set válido REQUEST_REVEAL
      return {
        isSet: true,
        detective: "Tommy Beresford & Tuppence Beresford",
        hasBoth: true
      };
    }
    
    const firstNonWildcard = nonWildcards[0];
    const allSameType = nonWildcards.every(card => card === firstNonWildcard);
    
    // Verificar si es un detective REQUEST_REVEAL_SECRET
    const isRequestReveal = requestRevealDetectives.includes(firstNonWildcard);
    
    // Validar que sean al menos 2 cartas del mismo detective
    const validCombination = cardTypes.length >= 2 && allSameType;
    
    return {
      isSet: allSameType && isRequestReveal && validCombination,
      detective: isRequestReveal ? firstNonWildcard : null,
      hasBoth: false
    };
  }, [selectedCardsTypes]);

  // Detectar Parker Pyne (ocultar secreto revelado)
  const isParkerPyneSet = useMemo(() => {
    const cardTypes = selectedCardsTypes;
    
    if (cardTypes.length < 2) return false;
    
    // Filtrar comodines
    const nonWildcards = cardTypes.filter(card => card !== "Harley Quin Wildcard");
    
    if (nonWildcards.length === 0) return false;
    
    const firstNonWildcard = nonWildcards[0];
    const allSameType = nonWildcards.every(card => card === firstNonWildcard);
    
    // Es Parker Pyne si todas las cartas no-comodín son Parker Pyne
    const isParkerPyne = firstNonWildcard === "Parker Pyne";
    
    // Validar combinaciones: 2 Parker Pyne o 1 Parker Pyne + 1 comodín
    const validCombination = cardTypes.length >= 2 && allSameType;
    
    return allSameType && isParkerPyne && validCombination;
  }, [selectedCardsTypes]);

  const isPoirotOrMissMarpleSet = useMemo(() => {
    const cardTypes = selectedCardsTypes;
    
    // Necesitamos al menos 2 cartas para hacer un set
    if (cardTypes.length < 2) return false;
    
    // Contar comodines (Harley Quin Wildcard)
    const wildcards = cardTypes.filter(card => card === "Harley Quin Wildcard");
    const wildcardCount = wildcards.length;
    
    // Obtener las cartas que no son comodines
    const nonWildcards = cardTypes.filter(card => card !== "Harley Quin Wildcard");
    
    // Si todas son comodines, no es un set válido de Poirot/Miss Marple
    if (nonWildcards.length === 0) return false;
    
    // Verificar que las cartas no-comodín sean todas iguales
    const firstNonWildcard = nonWildcards[0];
    const allSameType = nonWildcards.every(card => card === firstNonWildcard);
    
    // Debe ser Poirot o Miss Marple
    const isPoirotOrMarple = firstNonWildcard === "Hercule Poirot" || firstNonWildcard === "Miss Marple";
    
    // Validar combinaciones posibles:
    // - 3 iguales (3 Poirot o 3 Miss Marple)
    // - 2 iguales + 1 comodín
    // - 1 carta + 2 comodines
    const totalCards = cardTypes.length;
    const validCombination = (
      (totalCards === 3 && wildcardCount === 0 && allSameType) || // 3 iguales
      (totalCards === 3 && wildcardCount === 1 && allSameType) || // 2 + 1 comodín
      (totalCards === 3 && wildcardCount === 2 && allSameType)    // 1 + 2 comodines
    );
    
    return allSameType && isPoirotOrMarple && validCombination;
  }, [selectedCardsTypes]);

  // Limpiar el secreto guardado si cambian las cartas y ya no es un set de Poirot/Miss Marple
  // PERO NO limpiar si hay una carta detective pendiente de agregar a un set
  useEffect(() => {
    if (!isPoirotOrMissMarpleSet && secretToRevealAfterSet && !pendingDetectiveCard) {
      console.log("🧹 Limpiando secreto guardado (ya no es un set de Poirot/Miss Marple)");
      setSecretToRevealAfterSet(null);
    }
    
    // Limpiar secreto a ocultar si ya no es Parker Pyne Y no hay Parker Pyne pendiente
    if (!isParkerPyneSet && secretToHideAfterSet && pendingDetectiveCard?.type !== 'HIDE_SECRET') {
      console.log("🧹 Limpiando secreto a ocultar (ya no es Parker Pyne)");
      setSecretToHideAfterSet(null);
    }
    
    // Limpiar jugador objetivo si ya no es un set REQUEST_REVEAL
    if (!isRequestRevealDetectiveSet.isSet && targetPlayerForReveal) {
      console.log("🧹 Limpiando jugador objetivo (ya no es un set REQUEST_REVEAL)");
      setTargetPlayerForReveal(null);
      setSelectedOpponentId(null);
    }
  }, [isPoirotOrMissMarpleSet, secretToRevealAfterSet, pendingDetectiveCard, isRequestRevealDetectiveSet.isSet, targetPlayerForReveal, isParkerPyneSet, secretToHideAfterSet]);
  
  // En desgracia social: solo puede robar 1 vez, descartar 1 vez y finalizar turno
  const disableDraw =
    finished || (inSocialDisgrace && socialDisgraceDrawCount >= 1);
  const disableDiscard =
    finished || (inSocialDisgrace && socialDisgraceDiscardCount >= 1);
  const disableEndTurn = !isMyTurn || finished; // Puede finalizar turno incluso en desgracia social
  const disablePlaySet = inSocialDisgrace;
  const disablePlayEvent = inSocialDisgrace;
  
  // Debug para evento
  /* console.log("🎴 Estado botón evento:", {
    disableJugarEvent: state.disableJugarEvent,
    inSocialDisgrace,
    finalDisable: state.disableJugarEvent || inSocialDisgrace,
    selectedLength: selected.length,
    selectedCard: selected.length === 1 ? myHand.find(c => c.id === selected[0]) : null
  }); */

  const esJugableSet = (cards) => {
    if (!cards || cards.length === 0) return false;
    // Un set solo puede tener cartas de detective o lugar
    return cards.every(
      (card) => card.type === "DETECTIVE" || card.type === "PLACE"
    );
  };

  const handleJugarSet = async () => {
    const selectedCards = selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer);
    
    console.log("🃏 Cartas seleccionadas (estructura completa):", selectedCards);
    
    const serverIds = selectedCards.map((c) => String(c.serverId));
    console.log("📋 Server IDs extraídos:", serverIds);
    
    // Verificar si es un set de detectives que requiere selección de oponente
    // PERO NO JUGAR EL SET TODAVÍA - solo mostrar selector
    if (isRequestRevealDetectiveSet.isSet && !targetPlayerForReveal) {
      console.log("🕵️ Set de detective REQUEST_REVEAL detectado:", isRequestRevealDetectiveSet.detective);
      console.log("❌ NO se puede jugar sin seleccionar un jugador objetivo");
      return; // No hacer nada, esperar que seleccionen jugador
    }
    
    // Si ya hay un jugador seleccionado, enviar la notificación Y jugar el set
    if (isRequestRevealDetectiveSet.isSet && targetPlayerForReveal) {
      console.log("📢 Enviando solicitud de revelación a jugador:", targetPlayerForReveal);
      console.log("🃏 Server IDs a enviar:", serverIds);
      
      try {
        // 1. Primero enviar la solicitud al jugador objetivo
        const respTarget = await secretService.selectTarget({
          game_id: gameId,
          player_id: playerId,
          target_id: targetPlayerForReveal,
          detective_card_ids: serverIds,
        });
        console.log("✅ Solicitud enviada al jugador:", respTarget);
        
        // 2. Ahora jugar el set normalmente (sin effect_target ni effect_secret)
        // El efecto se ejecutará cuando el target revele su secreto
        const respPlay = await gameService.playSet({
          game_id: gameId,
          player_id: playerId,
          card_ids: serverIds,  // Usar card_ids en lugar de card_names
          // NO enviar effect_target_player_id ni effect_secret_index aquí
        });
        console.log("✅ Set jugado:", respPlay);
        
        // Detectar si es Satterthwaite con Wildcard
        console.log("🔍 Cartas seleccionadas para detectar bonus:", selectedCards);
        
        const hasSatterthwaite = selectedCards.some(card => {
          const isSatter = card.t === "Mr Satterthwaite" || 
                          card.type === "Mr Satterthwaite" ||
                          card.name === "Mr Satterthwaite" ||
                          (card.t && card.t.includes("Satterthwaite"));
          if (isSatter) console.log("✅ Satterthwaite encontrado:", card);
          return isSatter;
        });
        
        const hasWildcard = selectedCards.some(card => {
          const isWild = card.type === "WILDCARD" || 
                         (card.t && card.t.toLowerCase().includes("wildcard")) ||
                         (card.name && card.name.toLowerCase().includes("wildcard")) ||
                         card.t === "Harley Quin Wildcard";
          if (isWild) console.log("✅ Wildcard encontrado:", card);
          return isWild;
        });
        
        console.log(`🎭 ¿Tiene Satterthwaite? ${hasSatterthwaite}`);
        console.log(`🃏 ¿Tiene Wildcard? ${hasWildcard}`);
        
        // Guardar el bonus para mostrarlo después de que se revele el secreto
        if (hasSatterthwaite && hasWildcard) {
          console.log("🎉 BONUS ACTIVADO: Se mostrará mensaje después de la revelación");
          setSatterthwaiteBonus(true);
        }
        
        // Recargar las cartas de la mano para que desaparezcan las jugadas
        await loadCards();
        
        // Mostrar mensaje flotante en lugar de alert
        const targetName = opponents.find(p => p.id === targetPlayerForReveal)?.name || "jugador";
        setWaitingRevealMessage(`Esperando a que ${targetName} revele su secreto...`);
        
        // Limpiar estados
        setTargetPlayerForReveal(null);
        setSelectedOpponentId(null);
        setSelected([]);
        
      } catch (err) {
        console.error("❌ Error al enviar solicitud:", err);
        alert(err?.message || "Error al enviar la solicitud.");
      }
      return;
    }
    
    // Si es un set de Poirot/Miss Marple y hay un secreto seleccionado,
    // enviar los datos del efecto al backend
    if (isPoirotOrMissMarpleSet && secretToRevealAfterSet) {
      console.log("🎯 Jugando set con efecto de revelación:", secretToRevealAfterSet);
      
      const { opponentId, index } = secretToRevealAfterSet;
      
      // Asegurarse de que sean números
      const targetPlayerId = Number(opponentId);
      const targetSecretIndex = Number(index);
      
      console.log("📤 Enviando al backend:", {
        effect_target_player_id: targetPlayerId,
        effect_secret_index: targetSecretIndex,
        tipos: {
          targetPlayerId: typeof targetPlayerId,
          targetSecretIndex: typeof targetSecretIndex
        }
      });
      
      try {
        // Llamar al servicio con los parámetros del efecto
        const response = await gameService.playSet({
          game_id: gameId,
          player_id: playerId,
          card_ids: serverIds,
          effect_target_player_id: targetPlayerId,
          effect_secret_index: targetSecretIndex,
        });
        
        console.log("✅ Set jugado y secreto revelado por el backend:", response);
        
        // Recargar la mano del jugador (esto limpia las cartas jugadas)
        await loadCards();
        
        // Limpiar estados de secreto
        setSecretToRevealAfterSet(null);
        setSelectedOpponentSecret(null);
        
        // Refrescar sets jugados
        await refreshPlayedSets();
        
      } catch (err) {
        console.error("❌ Error al jugar set con efecto:", err);
        alert(err?.message || "Error al jugar set con efecto.");
      }
    } 
    // Si es un set de Parker Pyne y hay un secreto revelado seleccionado, ocultarlo
    else if (isParkerPyneSet && secretToHideAfterSet) {
      console.log("🎯 Parker Pyne jugado - Ocultando secreto:", secretToHideAfterSet);
      
      const { opponentId, index } = secretToHideAfterSet;
      
      // Asegurarse de que sean números
      const targetPlayerId = Number(opponentId);
      const targetSecretIndex = Number(index);
      
      console.log("📤 Enviando al backend:", {
        effect_target_player_id: targetPlayerId,
        effect_secret_index: targetSecretIndex,
        tipos: {
          targetPlayerId: typeof targetPlayerId,
          targetSecretIndex: typeof targetSecretIndex
        }
      });
      
      try {
        // Llamar al servicio con los parámetros del efecto
        const response = await gameService.playSet({
          game_id: gameId,
          player_id: playerId,
          card_ids: serverIds,
          effect_target_player_id: targetPlayerId,
          effect_secret_index: targetSecretIndex,
        });
        
        console.log("✅ Set de Parker Pyne jugado y secreto ocultado:", response);
        
        // Recargar la mano del jugador (esto limpia las cartas jugadas)
        await loadCards();
        
        // Limpiar estados de secreto
        setSecretToHideAfterSet(null);
        setSelectedOpponentSecret(null);
        setSelectedMySecretIndex(null);
        
        // Refrescar sets jugados
        await refreshPlayedSets();
        
      } catch (err) {
        console.error("❌ Error al jugar Parker Pyne:", err);
        alert(err?.message || "Error al ocultar secreto.");
      }
    } 
    else {
      // Jugar set normal sin efecto
      await onJugarSet(serverIds);
    }
  };

  const handleConfirmAddCard = async (targetSet, card) => {
    try {
      const setId = targetSet.setId || targetSet.id;
      
      // 🎭 ARIADNE OLIVER: Se añade al set de otro jugador y ese jugador debe revelar secreto
      const isAriadneOliver = card.t === "Ariadne Oliver";
      
      // Verificar si la carta es Poirot o Miss Marple (REVEAL_SECRET)
      const isRevealSecretDetective = card.t === "Hercule Poirot" || card.t === "Miss Marple";
      const isParkerPyneDetective = card.t === "Parker Pyne";
      
      // Verificar si la carta es REQUEST_REVEAL detective
      const isRequestRevealDetective = [
        "Tommy Beresford",
        "Tuppence Beresford",
        "Lady Eileen 'Bundle' Brent",
        "Mr Satterthwaite"
      ].includes(card.t);
      
      if (isAriadneOliver) {
        // Validar que el set pertenece a otro jugador
        const targetSetOwnerId = targetSet.player_id || targetSet.playerId;
        
        if (!targetSetOwnerId || Number(targetSetOwnerId) === Number(playerId)) {
          console.warn("⚠️ Ariadne Oliver solo puede agregarse a sets de otros jugadores");
          alert("Ariadne Oliver solo puede agregarse a sets de otros jugadores");
          return;
        }
        
        console.log("🎭 Detectado Ariadne Oliver - Set del jugador:", targetSetOwnerId);
        
        // Agregar Ariadne sin especificar secreto (el backend pedirá al dueño que revele)
        const actualServerId = card.serverId || card.id || card.t;
        await addSpecificCardToSet({
          setId: setId,
          cardServerId: actualServerId
          // NO enviamos effect_target_player_id ni effect_secret_index
          // El backend enviará un evento WebSocket al dueño del set
        });
        
        setSetToAddCard(null);
        await loadCards();
        await refreshPlayedSets();
        
      } else if (isRevealSecretDetective) {
        // Si es Poirot/Miss Marple, guardar pendiente y pedir selección de secreto
        const actualServerId = card.serverId || card.id || card.t;
        setPendingDetectiveCard({
          setId: setId,
          cardId: card.t,
          cardServerId: actualServerId,
          type: 'REVEAL_SECRET'
        });
        setSetToAddCard(null); // Cerrar modal de selección de carta
      } else if (isParkerPyneDetective) {
        // Si es Parker Pyne, guardar pendiente y pedir selección de secreto revelado para ocultar
        const actualServerId = card.serverId || card.id || card.t;
        setPendingDetectiveCard({
          setId: setId,
          cardId: card.t,
          cardServerId: actualServerId,
          type: 'HIDE_SECRET'
        });
        setSetToAddCard(null); // Cerrar modal de selección de carta
      } else if (isRequestRevealDetective) {
        // Si es REQUEST_REVEAL detective, guardar pendiente y pedir selección de jugador
        const actualServerId = card.serverId || card.id || card.t;
        setPendingDetectiveCard({
          setId: setId,
          cardId: card.t,
          cardServerId: actualServerId,
          type: 'REQUEST_REVEAL'
        });
        setSetToAddCard(null); // Cerrar modal de selección de carta
      } else {
        // Carta normal, agregar directamente sin efecto usando la nueva función
        await addSpecificCardToSet({
          setId: setId,
          cardServerId: card.serverId
        });
        setSetToAddCard(null);
      }
    } catch (err) {
      console.error("Error al agregar carta:", err);
    }
  };
  
  // Función para confirmar agregar carta detective después de seleccionar secreto (Poirot/Miss Marple)
  const handleConfirmAddDetectiveCard = async () => {
    try {
      if (!pendingDetectiveCard || !secretToRevealAfterSet) {
        console.warn("⚠️ Falta información para completar la acción");
        return;
      }
      
      await addSpecificCardToSet({
        setId: pendingDetectiveCard.setId,
        cardServerId: pendingDetectiveCard.cardServerId,
        effect_target_player_id: Number(secretToRevealAfterSet.opponentId),
        effect_secret_index: Number(secretToRevealAfterSet.index)
      });
      
      // Limpiar todos los estados
      setPendingDetectiveCard(null);
      setSecretToRevealAfterSet(null);
      setSelectedOpponentSecret(null);
      await loadCards();
      
    } catch (err) {
      console.error("Error al agregar carta detective:", err);
      // Mostrar error en consola en lugar de alert
    }
  };

  // Función para confirmar agregar Parker Pyne después de seleccionar secreto revelado para ocultar
  const handleConfirmAddParkerPyneCard = async () => {
    try {
      if (!pendingDetectiveCard || !secretToHideAfterSet) {
        console.warn("⚠️ Falta información para completar la acción de Parker Pyne");
        return;
      }
      
      await addSpecificCardToSet({
        setId: pendingDetectiveCard.setId,
        cardServerId: pendingDetectiveCard.cardServerId,
        effect_target_player_id: Number(secretToHideAfterSet.opponentId),
        effect_secret_index: Number(secretToHideAfterSet.index)
      });
      
      // Limpiar todos los estados
      setPendingDetectiveCard(null);
      setSecretToHideAfterSet(null);
      setSelectedOpponentSecret(null);
      setSelectedMySecretIndex(null);
      await loadCards();
      
    } catch (err) {
      console.error("Error al agregar Parker Pyne:", err);
    }
  };

  // Función para confirmar agregar carta REQUEST_REVEAL detective después de seleccionar jugador
  const handleConfirmAddRequestRevealCard = async () => {
    try {
      console.log("🚀 handleConfirmAddRequestRevealCard - Estado:", {
        pendingDetectiveCard,
        selectedOpponentId,
        targetPlayerForReveal
      });
      
      if (!pendingDetectiveCard || !selectedOpponentId) {
        console.warn("⚠️ Falta información para completar la acción de REQUEST_REVEAL", {
          hasPendingCard: !!pendingDetectiveCard,
          hasSelectedOpponent: !!selectedOpponentId
        });
        return;
      }
      
      // Solo agregar la carta al set (NO ejecutar el efecto todavía)
      console.log("➕ Agregando carta REQUEST_REVEAL al set:", pendingDetectiveCard.cardId);
      await addSpecificCardToSet({
        setId: pendingDetectiveCard.setId,
        cardServerId: pendingDetectiveCard.cardServerId
      });
      
      console.log("✅ Carta agregada exitosamente, ahora debes solicitar la revelación");
      
      // Guardar información de la carta agregada para mostrar botón de solicitar revelación
      setJustAddedRequestRevealCard({
        setId: pendingDetectiveCard.setId,
        cardName: pendingDetectiveCard.cardId,
        targetPlayerId: selectedOpponentId
      });
      
      // Guardar el target seleccionado para usarlo después con el botón de solicitar revelación
      setTargetPlayerForReveal(selectedOpponentId);
      
      // Limpiar estados temporales
      setPendingDetectiveCard(null);
      setSelectedOpponentId(null);
      
      // Recargar cartas y sets jugados
      await loadCards();
      await refreshPlayedSets();
      
    } catch (err) {
      console.error("Error al agregar carta REQUEST_REVEAL detective:", err);
    }
  };

  // 🎭 Función para revelar secreto propio cuando Ariadne Oliver fue agregada a tu set
  const handleConfirmAddAriadneCard = async () => {
    console.log("🎭🎭🎭 CLICK EN BOTÓN ARIADNE - Inicio de función");
    try {
      console.log("🎭 handleConfirmAddAriadneCard - Estado:", {
        ariadneRevealRequest,
        selectedMySecretIndex,
        mySecrets
      });
      
      if (!ariadneRevealRequest || selectedMySecretIndex === null) {
        console.warn("⚠️ Falta información para revelar secreto por Ariadne Oliver", {
          hasRequest: !!ariadneRevealRequest,
          hasSelectedSecret: selectedMySecretIndex !== null
        });
        alert("⚠️ Debes seleccionar un secreto primero");
        return;
      }
      
      console.log("🎭 Revelando secreto propio debido a Ariadne Oliver");
      
      // Revelar mi secreto usando el endpoint normal de reveal
      const secretToReveal = mySecrets[selectedMySecretIndex];
      console.log("🎭 Secreto a revelar:", secretToReveal, "índice:", selectedMySecretIndex);
      
      await secretService.reveal({
        player_id: playerId,
        game_id: gameId,
        secret_index: selectedMySecretIndex
      });
      
      console.log("✅ Secreto revelado exitosamente por Ariadne Oliver:", secretToReveal);
      
      // Limpiar estados
      setAriadneRevealRequest(null);
      setSelectedMySecretIndex(null);
      
      // Recargar datos
      await loadSecrets();
      await refreshPlayedSets();
      
    } catch (err) {
      console.error("❌ Error al revelar secreto por Ariadne Oliver:", err);
      alert("Error al revelar secreto: " + err.message);
    }
  };

  const [setToAddCard, setSetToAddCard] = useState(null);
  
  // Detectar si el modal de "agregar carta" está abierto con cartas detectivescas disponibles
  const hasDetectiveCardToAdd = useMemo(() => {
    if (!setToAddCard) return false;
    const revealSecretDetectives = ["Hercule Poirot", "Miss Marple"];
    const requestRevealDetectives = ["Tommy Beresford", "Tuppence Beresford", "Lady Eileen 'Bundle' Brent", "Mr Satterthwaite"];
    const allDetectives = [...revealSecretDetectives, ...requestRevealDetectives];
    return myHand.some(card => allDetectives.includes(card.t));
  }, [setToAddCard, myHand]);

  const handleAddCardClick = (targetSet) => {
    setSetToAddCard(targetSet);
  };

  const goToGameList = () => navigate("/listarpartida");

  // Oponentes calculados a partir de playersList (excluye al jugador actual)
  const opponents = useMemo(() => {
    try {
      const result = (playersList || [])
        .filter((p) => String(p.id) !== String(playerId))
        .map((p) => {
          return {
            ...p, // ← AGREGAR TODAS LAS PROPIEDADES DEL JUGADOR
            // Solo usar allPlayersSecrets si p.secrets no existe o está vacío
            secrets:
              Array.isArray(p.secrets) && p.secrets.length > 0
                ? p.secrets
                : allPlayersSecrets?.[p.id]?.secrets?.map((s, idx) => ({
                    type: s,
                    value: s,
                    revealed:
                      allPlayersSecrets[p.id]?.revealedIndexes?.includes(idx) ||
                      false,
                  })) || [],
          };
        });
      return result;
    } catch (e) {
      console.error('❌ Error en opponents useMemo:', e);
      return [];
    }
  }, [playersList, playerId, allPlayersSecrets]);

  const handleSelectOpponentSecret = (opponentId, index) => {
    // Si hay una carta REQUEST_REVEAL pendiente, seleccionar al JUGADOR en lugar del secreto
    if (pendingDetectiveCard && pendingDetectiveCard.type === 'REQUEST_REVEAL') {
      handleSelectOpponent(opponentId);
      return;
    }
    
    setSelectedOpponentSecret((prev) => {
      // toggle si vuelven a hacer click en el mismo
      if (
        prev &&
        String(prev.opponentId) === String(opponentId) &&
        prev.index === index
      ) {
        // Si se deselecciona, limpiar también los secretos guardados
        setSecretToRevealAfterSet(null);
        setSecretToHideAfterSet(null);
        return null;
      }
      
      // Si hay una carta detective REVEAL_SECRET pendiente, guardar el secreto para enviar con la carta
      if (pendingDetectiveCard && pendingDetectiveCard.type === 'REVEAL_SECRET') {
        setSecretToRevealAfterSet({ opponentId, index });
        return { opponentId, index };
      }
      
      // Si hay una carta detective HIDE_SECRET (Parker Pyne) pendiente, guardar el secreto revelado para ocultar
      if (pendingDetectiveCard && pendingDetectiveCard.type === 'HIDE_SECRET') {
        // Verificar que el secreto esté revelado
        const opponent = opponents.find(p => String(p.id) === String(opponentId));
        const secret = opponent?.secrets?.[index];
        
        if (secret && secret.revealed) {
          setSecretToHideAfterSet({ 
            opponentId, 
            secret: secret.type || secret.value,
            index 
          });
          return { opponentId, index };
        } else {
          console.warn("⚠️ Parker Pyne solo puede ocultar secretos REVELADOS");
          return prev;
        }
      }
      
      // Si es un set de Parker Pyne, guardar el secreto REVELADO para ocultarlo después del set
      if (isParkerPyneSet && selected.length > 0) {
        // Verificar que el secreto esté revelado
        const opponent = opponents.find(p => String(p.id) === String(opponentId));
        const secret = opponent?.secrets?.[index];
        
        if (secret && secret.revealed) {
          setSecretToHideAfterSet({ 
            opponentId, 
            secret: secret.type || secret.value,
            index 
          });
        } else {
          // Si no está revelado, mostrar mensaje
          console.warn("⚠️ Parker Pyne solo puede ocultar secretos REVELADOS");
          return prev;
        }
        return { opponentId, index };
      }
      
      // Si es un set de Poirot o Miss Marple, guardar el secreto para revelarlo después del set
      if (isPoirotOrMissMarpleSet && selected.length > 0) {
        setSecretToRevealAfterSet({ opponentId, index });
      }
      
      return { opponentId, index };
    });
  };

  // Selección de secreto propio (para revelar cuando el rival te lo pida)
  const [selectedMySecretIndex, setSelectedMySecretIndex] = useState(null);
  
  // 🎭 Debug para Ariadne Oliver - DEBE estar después de la declaración de selectedMySecretIndex
  useEffect(() => {
    console.log("🎭 CAMBIO EN ariadneRevealRequest:", ariadneRevealRequest);
    console.log("🎭 CAMBIO EN selectedMySecretIndex:", selectedMySecretIndex);
    console.log("🎭 ¿Botón visible?", ariadneRevealRequest && selectedMySecretIndex !== null);
  }, [ariadneRevealRequest, selectedMySecretIndex]);
  
  // Tracking de índices de secretos revelados (para mostrar indicador visual)
  // IMPORTANTE: Inicializar vacío - se cargará desde el backend
  const [myRevealedSecretIndexes, setMyRevealedSecretIndexes] = useState([]);
  const [revealedIndexesLoaded, setRevealedIndexesLoaded] = useState(false);

  // Cargar índices de secretos revelados desde el backend cuando se cargan los secretos
  // Este es el efecto PRINCIPAL que sincroniza con el servidor
  useEffect(() => {
    if (!gameId || !playerId || !mySecrets || mySecrets.length === 0) return;

    const loadRevealedIndexes = async () => {
      try {
        const baseUrl =
          import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
        const res = await fetch(
          `${baseUrl}/game/${encodeURIComponent(
            gameId
          )}/secretos?player_id=${playerId}`,
          {
            headers: { "X-Player-Id": String(playerId) },
          }
        );

        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.revealed_secret_indexes)) {
            console.log(
              "✅ Cargando índices revelados desde backend:",
              data.revealed_secret_indexes
            );
            setMyRevealedSecretIndexes(data.revealed_secret_indexes);
            setRevealedIndexesLoaded(true);
          }
        }
      } catch (e) {
        console.warn("Error al cargar índices revelados desde backend:", e);
        // Fallback: cargar desde localStorage solo si falla el backend
        try {
          const storageKey = `revealed_secrets_${gameId}_${playerId}`;
          const stored = localStorage.getItem(storageKey);
          if (stored) {
            const parsed = JSON.parse(stored);
            console.log("⚠️ Fallback: cargando desde localStorage:", parsed);
            setMyRevealedSecretIndexes(Array.isArray(parsed) ? parsed : []);
          }
        } catch (e2) {
          console.warn("Error al cargar desde localStorage:", e2);
        }
        setRevealedIndexesLoaded(true);
      }
    };

    loadRevealedIndexes();
    // Solo cargar una vez cuando cambian los secretos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mySecrets]);

  // Backup en localStorage SOLO después de que se haya cargado desde el backend
  useEffect(() => {
    if (!revealedIndexesLoaded) return; // No guardar hasta que hayamos cargado del backend

    try {
      const storageKey = `revealed_secrets_${gameId}_${playerId}`;
      localStorage.setItem(storageKey, JSON.stringify(myRevealedSecretIndexes));
      console.log("💾 Guardando en localStorage:", myRevealedSecretIndexes);
    } catch (e) {
      console.warn("Error al guardar secretos revelados en localStorage:", e);
    }
  }, [myRevealedSecretIndexes, gameId, playerId, revealedIndexesLoaded]);

  const handleSelectMySecret = (index) => {
    console.log("🎯 handleSelectMySecret - índice seleccionado:", index);
    console.log("🎯 Estado actual ariadneRevealRequest:", ariadneRevealRequest);
    console.log("🎯 ¿Es Parker Pyne?:", isParkerPyneSet);
    console.log("🎯 ¿Pending detective card (HIDE_SECRET)?:", pendingDetectiveCard?.type === 'HIDE_SECRET');
    
    // Si hay una carta Parker Pyne pendiente de agregar a un set y el secreto está revelado
    if (pendingDetectiveCard?.type === 'HIDE_SECRET' && myRevealedSecretIndexes.includes(index)) {
      console.log("🎯 Parker Pyne pendiente: Seleccionando mi propio secreto revelado para ocultar");
      
      if (selectedMySecretIndex === index) {
        console.log("🔄 Deseleccionando secreto propio");
        setSecretToHideAfterSet(null);
        setSelectedMySecretIndex(null);
        return;
      }
      
      const secret = mySecrets[index];
      setSecretToHideAfterSet({ 
        opponentId: playerId, // Mi propio ID
        secret: secret,
        index: index,
        isOwnSecret: true // Flag para indicar que es secreto propio
      });
      setSelectedMySecretIndex(index);
      return;
    }
    
    // Si es Parker Pyne y el secreto está revelado, permitir selección para ocultar
    if (isParkerPyneSet && myRevealedSecretIndexes.includes(index)) {
      console.log("🎯 Parker Pyne: Seleccionando mi propio secreto revelado para ocultar");
      
      // Toggle: si ya está seleccionado, deseleccionar
      if (selectedMySecretIndex === index) {
        console.log("🔄 Deseleccionando secreto propio");
        setSecretToHideAfterSet(null);
        setSelectedMySecretIndex(null);
        return;
      }
      
      const secret = mySecrets[index];
      setSecretToHideAfterSet({ 
        opponentId: playerId, // Mi propio ID
        secret: secret,
        index: index,
        isOwnSecret: true // Flag para indicar que es secreto propio
      });
      setSelectedMySecretIndex(index);
      return;
    }
    
    setSelectedMySecretIndex((prev) => {
      const newValue = prev === index ? null : index;
      console.log("🎯 Nuevo selectedMySecretIndex:", newValue);
      return newValue;
    });
  };

  // Modal para revelar mi propio secreto
  const [showConfirmRevealMySecret, setShowConfirmRevealMySecret] =
    useState(false);
  const [showConfirmRevealRequested, setShowConfirmRevealRequested] =
    useState(false);

  const handleRevealMySecret = () => {
    if (selectedMySecretIndex === null) return;
    
    // Si hay un REQUEST_REVEAL pendiente, manejar de forma diferente
    if (revealRequestFrom) {
      setShowConfirmRevealRequested(true);
    } else {
      setShowConfirmRevealMySecret(true);
    }
  };

  const handleConfirmRevealMySecret = async () => {
    if (selectedMySecretIndex === null) return;

    const secretToReveal = mySecrets[selectedMySecretIndex];
    console.log(
      "Revelando mi secreto:",
      secretToReveal,
      "índice:",
      selectedMySecretIndex
    );

    try {
      const resp = await secretService.reveal({
        game_id: gameId,
        player_id: playerId,
        secret: secretToReveal,
      });
      console.log("Respuesta revelar mi secreto:", resp);

      // Agregar el índice a la lista de secretos revelados
      setMyRevealedSecretIndexes((prev) => {
        if (prev.includes(selectedMySecretIndex)) return prev;
        return [...prev, selectedMySecretIndex];
      });
    } catch (err) {
      console.error("Error al revelar secreto:", err);
    }

    setShowConfirmRevealMySecret(false);
    setSelectedMySecretIndex(null);
  };

  const handleConfirmRevealRequested = async () => {
    if (selectedMySecretIndex === null || !revealRequestFrom) return;

    const secretToReveal = mySecrets[selectedMySecretIndex];
    console.log(
      "Revelando secreto solicitado por:",
      revealRequestFrom.requesterName,
      "secreto:",
      secretToReveal,
      "índice:",
      selectedMySecretIndex
    );

    try {
      // Usar el endpoint normal de reveal con secret_index
      const resp = await secretService.reveal({
        game_id: gameId,
        player_id: playerId,
        secret_index: selectedMySecretIndex,  // Enviar índice en lugar de nombre
      });
      console.log("Respuesta revelar secreto solicitado:", resp);

      // Agregar el índice a la lista de secretos revelados
      setMyRevealedSecretIndexes((prev) => {
        if (prev.includes(selectedMySecretIndex)) return prev;
        return [...prev, selectedMySecretIndex];
      });

      // Limpiar el estado de reveal request
      onRevealRequestComplete();
    } catch (err) {
      console.error("Error al revelar secreto solicitado:", err);
    }

    setShowConfirmRevealRequested(false);
    setSelectedMySecretIndex(null);
    setRequestedRevealMessage(null); // Limpiar mensaje flotante después de cerrar modal
    loadSecrets();
  };

  // Revelar secreto específico de un rival (carta seleccionada)
  const [showConfirmRevealOpponentSecret, setShowConfirmRevealOpponentSecret] =
    useState(false);

  const handleRevealOpponentSecret = () => {
    if (!selectedOpponentSecret) return;
    setShowConfirmRevealOpponentSecret(true);
  };

  const handleConfirmRevealOpponentSecret = async () => {
    if (!selectedOpponentSecret) return;

    const { opponentId, index } = selectedOpponentSecret;
    const opponent = opponents.find((p) => String(p.id) === String(opponentId));

    console.log(
      "🔍 Revelando secreto del rival:",
      opponent?.name,
      "índice:",
      index
    );

    try {
      // Revela el secreto del jugador objetivo por índice
      const resp = await secretService.reveal({
        game_id: gameId,
        player_id: opponentId,
        secret_index: index,
      });
      console.log("✅ Respuesta revelar rival:", resp);

      // SI NO es el asesino, hacer actualización optimista
      // Si ES el asesino, el evento WebSocket "murderer_revealed" lo manejará
      const revealedSecret = resp?.revealed_secret;
      const isMurderer = revealedSecret === "You're the Murderer!!";
      
      if (!isMurderer) {
        // Actualización optimista solo para secretos normales
        setPlayersList((prev) => {
          try {
            return prev.map((p) => {
              if (String(p.id) !== String(opponentId)) return p;
              const secretsArr = Array.isArray(p.secrets) ? [...p.secrets] : null;
              if (!secretsArr) return p; // si no existe, esperamos al próximo polling
              secretsArr[index] = {
                ...(typeof secretsArr[index] === "object" &&
                secretsArr[index] !== null
                  ? secretsArr[index]
                  : {}),
                type: revealedSecret ?? "revealed",
                revealed: true,
                visible: true,
                status: "revealed",
              };
              return { ...p, secrets: secretsArr };
            });
          } catch {
            return prev;
          }
        });
      } else {
        console.log("🔴 ES EL ASESINO - Esperando evento WebSocket murderer_revealed");
      }
    } catch (err) {
      console.error("❌ Error al revelar secreto del rival:", err);
    }

    setShowConfirmRevealOpponentSecret(false);
    setSelectedOpponentSecret(null);
  };

  // Selección de jugador oponente (para pedirle que revele un secreto)
  // IMPORTANTE: Usar el estado del hook, no crear uno local
  const selectedOpponentId = state.selectedOpponentId;
  const setSelectedOpponentId = actions.setSelectedOpponentId;
  
  const [showConfirmRevealRequest, setShowConfirmRevealRequest] =
    useState(false);
  // Nuevos estados para las acciones de jugador
  const [showConfirmStealSecret, setShowConfirmStealSecret] = useState(false);
  const [showConfirmPassHandCard, setShowConfirmPassHandCard] = useState(false);
  const [showConfirmStealRevealedSecret, setShowConfirmStealRevealedSecret] =
    useState(false);

  const selectedOpponentSecretData = useMemo(() => {
    if (!selectedOpponentSecret) return null;
    const { opponentId, index } = selectedOpponentSecret;
    const opponent = playersList.find(
      (p) => String(p.id) === String(opponentId)
    );

    // Si no encontramos al oponente o sus secretos
    if (
      !opponent ||
      !Array.isArray(opponent.secrets) ||
      !opponent.secrets[index]
    ) {
      return {
        isRevealed: false,
        opponentId,
        index,
        opponentName: opponent?.name,
      };
    }

    const secret = opponent.secrets[index];

    // Verificamos el estado 'revealed' (incluimos varias formas por si acaso)
    const isRevealed =
      secret.revealed || secret.is_revealed || secret.status === "revealed";

    return {
      ...secret,
      isRevealed,
      opponentId,
      index,
      opponentName: opponent?.name ?? `Jugador ${opponentId}`,
    };
  }, [selectedOpponentSecret, playersList]);

  const handleSelectOpponent = (opponentId) => {
    console.log("🎯 handleSelectOpponent called with:", opponentId);
    setSelectedOpponentId((prev) => {
      const newValue = String(prev) === String(opponentId) ? null : opponentId;
      console.log("🎯 selectedOpponentId updated:", prev, "→", newValue);
      return newValue;
    });
    
    // Si es un set de detective REQUEST_REVEAL, también guardar el objetivo
    if (isRequestRevealDetectiveSet.isSet) {
      if (String(targetPlayerForReveal) === String(opponentId)) {
        setTargetPlayerForReveal(null);
      } else {
        setTargetPlayerForReveal(opponentId);
      }
    }
  };

  const handleRequestReveal = () => {
    if (!selectedOpponentId) return;
    setShowConfirmRevealRequest(true);
  };

  const handleConfirmRevealRequest = async () => {
    if (!selectedOpponentId) return;

    const selectedOpponent = opponents.find(
      (p) => String(p.id) === String(selectedOpponentId)
    );
    console.log(
      "Seleccionando jugador objetivo:",
      selectedOpponent?.name ?? selectedOpponentId
    );

    try {
      const resp = await secretService.selectTarget({
        game_id: gameId,
        player_id: playerId,
        target_id: selectedOpponentId,
      });
      console.log("Respuesta seleccionar jugador:", resp);
    } catch (err) {
      console.error("Error al seleccionar jugador:", err);
    }

    setShowConfirmRevealRequest(false);
    setSelectedOpponentId(null);
    loadSecrets();
  };

  //--- para ROBAR SECRETO ---
  const handleStealSecretClick = () => {
    if (!selectedOpponentId) return;
    setShowConfirmStealSecret(true);
  };

  const handleConfirmStealSecret = async () => {
    if (!selectedOpponentSecretData) return;

    const { opponentId, index, type, opponentName } =
      selectedOpponentSecretData;
    
    console.log("🔍 Iniciando robo de secreto revelado con nueva función");
    console.log("📤 Parámetros:", {
      secretCard: type,
      secretIndex: index,
      victimPlayerId: opponentId
    });

    try {
      // Usar la nueva función que reutiliza la lógica de "And then there was one more..."
      await actions.handleStealRevealedSecret(
        type,           // secretCard (ej: "Secret", "Alibi")
        index,          // secretIndex
        opponentId      // victimPlayerId
      );
      
      console.log("✅ Secreto robado exitosamente");
      
      // Cerrar modal y limpiar selección
      setShowConfirmStealRevealedSecret(false);
      setSelectedOpponentSecret(null);
      
    } catch (err) {
      console.error("❌ Error al robar secreto:", err);
      alert(`Error al robar secreto: ${err.message || err}`);
    }
  };

  //---para PASAR UNA CARTA A LOS DEMAS JUGADORES EN UNA DIRECCION ---
/*   const handlePassHandCardClick = () => {
    if (!selectedOpponentId) return;
    setShowConfirmPassHandCard(true);
  };

  const handleConfirmPassHandCard = async () => {
    if (!selectedOpponentId) return;

    const opponentName = opponents.find(
      (p) => String(p.id) === String(selectedOpponentId)
    )?.name;

    try {
      // como se deberia ver el endpoint
      //const response = await cardService.PassHandCard({
      //   game_id: gameId,
      //   player_id: playerId,
      //   target_id: selectedOpponentId
      // });
      alert(`pasaste una carta a la mano de ${opponentName}.`);
    } catch (err) {
      console.error("Error al pasar una carta:", err);
    }

    setShowConfirmPassHandCard(false);
    setSelectedOpponentId(null);
  };

  // ===== HANDLERS PARA SELECTOR DE DETECTIVES =====
  const handleSelectDetectiveTarget = (targetId) => {
    setSelectedTargetId(targetId);
  };

  const handleConfirmDetectiveEffect = async () => {
    if (!selectedTargetId || !pendingEffect) return;

    console.log("🎯 Confirmando efecto detective para jugador:", selectedTargetId);

    try {
      await executeInteractiveEffect({
        targetPlayerId: selectedTargetId
      });
    } catch (error) {
      console.error("❌ Error ejecutando efecto detective:", error);
      alert("Error al ejecutar el efecto. Intenta nuevamente.");
    }
  };

  const handleCancelDetectiveEffect = () => {
    cancelPendingEffect();
    setShowDetectiveSelector(false);
    setSelectedTargetId(null);
  };

*/
  const handleStealRevealedSecretClick = () => {
    if (!selectedOpponentSecretData || !selectedOpponentSecretData.isRevealed)
      return;
    setShowConfirmStealRevealedSecret(true);
  }; 

  // Handlers para "And then there was one more..."
  const handleSecretSelected = (secret) => {
    console.log("🎯 Secreto seleccionado para 'And then there was one more':", secret);
    setSelectedSecretForOneMore(secret);
    setShowOneMoreSecretModal(false);
    setShowPlayerSelectionModal(true);
  };

  const handlePlayerSelected = async (player) => {
    if (!selectedSecretForOneMore || !player) return;

    console.log("🎯 Jugador destino seleccionado:", player);
    console.log("📤 Datos completos a enviar:", {
      secret_card: selectedSecretForOneMore.secretCard,
      origin_player_id: selectedSecretForOneMore.playerId,
      target_player_id: player.id,
      secret_index: selectedSecretForOneMore.index,
    });

    // Guardar una copia en caso de que necesitemos restaurar el estado al fallar
    const secretBackup = selectedSecretForOneMore;

    // Marcar que estamos procesando para evitar que useEffect reabra modales
    setProcessingOneMore(true);

    // Cerrar modal inmediatamente para evitar que vuelva a aparecer durante la llamada
    setShowPlayerSelectionModal(false);
    // Limpiar selección local (optimista)
    setSelectedSecretForOneMore(null);
    setOneMoreSecretsData(null);

    try {
      await actions.handleOneMoreSecret(
        secretBackup.secretCard,
        player.id,
        secretBackup.playerId, // origin_player_id
        secretBackup.index // secret_index
      );
      // Éxito: nada más que hacer (ya limpiamos el UI de forma optimista)
    } catch (err) {
      console.error("Error al aplicar 'And then there was one more':", err);
      alert(`Error al aplicar el efecto de la carta: ${err.message || err}`);
      // Restaurar el estado para permitir reintento por parte del usuario
      setSelectedSecretForOneMore(secretBackup);
      setOneMoreSecretsData((d) => d || {});
      setShowPlayerSelectionModal(true);
    } finally {
      setProcessingOneMore(false);
    }
  };

  const handleCancelOneMoreSecret = () => {
    setShowOneMoreSecretModal(false);
    setShowPlayerSelectionModal(false);
    setSelectedSecretForOneMore(null);
    setOneMoreSecretsData(null);
    actions.setPendingOneMoreSecretCard(null);
  };

  // Wrap original onDescartar to increment discardVersion after success
  const handleDescartar = async () => {
    const serverIds = selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer)
      .map((c) => String(c.serverId));

    // En desgracia social, solo puede descartar 1 carta a la vez
    if (inSocialDisgrace && serverIds.length > 1) {
      alert("En desgracia social solo puedes descartar 1 carta a la vez");
      return;
    }

    // En desgracia social, verificar que no haya descartado ya
    if (inSocialDisgrace && socialDisgraceDiscardCount >= 1) {
      alert("Ya descartaste una carta este turno");
      return;
    }

    // Incrementar ANTES de descartar para evitar race conditions
    if (inSocialDisgrace) {
      setSocialDisgraceDiscardCount((count) => count + 1);
    }

    const result = await onDescartar(serverIds);
    // If discard was successful, increment discardVersion
    if (result !== false) {
      setDiscardVersion((v) => v + 1);
    } else {
      // Si falló, revertir el contador
      if (inSocialDisgrace) {
        setSocialDisgraceDiscardCount((count) => Math.max(0, count - 1));
      }
    }
  };

  // Wrap onReponer para incrementar contador en desgracia social
  const handleReponer = async () => {
    // En desgracia social, verificar que no haya robado ya
    if (inSocialDisgrace && socialDisgraceDrawCount >= 1) {
      alert("Ya robaste una carta este turno");
      return;
    }

    // Incrementar ANTES para evitar race conditions
    if (inSocialDisgrace) {
      setSocialDisgraceDrawCount((count) => count + 1);
    }

    const result = await onReponer();

    // Si falló, revertir el contador
    if (result === false && inSocialDisgrace) {
      setSocialDisgraceDrawCount((count) => Math.max(0, count - 1));
    }
  };

  // Wrap takeDraftCard para incrementar contador en desgracia social
  const handleTakeDraftCard = async (cardId) => {
    // En desgracia social, verificar que no haya robado ya
    if (inSocialDisgrace && socialDisgraceDrawCount >= 1) {
      alert("Ya robaste una carta este turno");
      return;
    }

    // Incrementar ANTES para evitar race conditions
    if (inSocialDisgrace) {
      setSocialDisgraceDrawCount((count) => count + 1);
    }

    const result = await actions.takeDraftCard(cardId);

    // Si falló, revertir el contador
    if (result === false && inSocialDisgrace) {
      setSocialDisgraceDrawCount((count) => Math.max(0, count - 1));
    }
  };

  // Wrapper para toggleSelected que limita a 1 carta en desgracia social
  const handleToggleSelected = (cardId) => {
    if (inSocialDisgrace) {
      // Si ya hay una carta seleccionada y se intenta seleccionar otra
      if (selected.length > 0 && !selected.includes(cardId)) {
        // Deseleccionar todo y seleccionar la nueva
        setSelected([cardId]);
        return;
      }
    }
    // Comportamiento normal
    actions.toggleSelected(cardId);
  };

  const esJugableEvento = (cards) => {
    if (!cards || cards.length !== 1) return false;
    const type = cards[0].type;
    console.log("el tipo de la carta es ", type);
    // Asumo que 'SUSPICION' también se juega como un evento
    return type === "Dead card folly" || type === "SUSPICION";
  };

  const handleJugarEvent = async () => {};

  return (
    <div className="mesa-page fullscreen">
      <div className="mesa-frame fill">
        <div className="mesa-cloth fill" style={{ position: "relative" }}>
          {/* Badge de desgracia social */}
          {inSocialDisgrace && (
            <div
              style={{
                position: "absolute",
                top: "20px",
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 1000,
                background: "linear-gradient(135deg, #ff6b6b 0%, #c92a2a 100%)",
                color: "white",
                padding: "10px 24px",
                borderRadius: "12px",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
                fontSize: "18px",
                fontWeight: "bold",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                border: "2px solid rgba(255, 255, 255, 0.2)",
              }}
            >
              <span style={{ fontSize: "24px" }}>🥲</span>
              <span>En Desgracia Social</span>
              <span style={{ fontSize: "12px", opacity: 0.9 }}>
                (Solo podes descartar 1, alzar 1 y finalizar turno)
              </span>
            </div>
          )}

          {/* --- (1/3) MENSAJE DE ESPERA FLOTANTE --- */}
          {waitMessage && (
            <div
              style={{
                position: "absolute",
                top: "20px",
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 999, // Un poco menos que el de desgracia
                background: "linear-gradient(135deg, #0288d1 0%, #01579b 100%)",
                color: "white",
                padding: "10px 24px",
                borderRadius: "12px",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
                fontSize: "16px",
                fontWeight: "bold",
              }}
            >
              {waitMessage}
            </div>
          )}

          <main
            style={{
              display: "flex",
              width: "100%",
              gap: "12px",
              justifyContent: "space-between",
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              padding: "20px",
            }}
          >
            <aside
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                paddingTop: "12px",
                width: "27%",
              }}
            >
              <div
                className="mesa-cards"
                style={{
                  //border: "2px solid rgba(232, 14, 28, 1)",
                  overflowY: "auto",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "flex-start",
                  alignContent: "flex-start",
                  gap: "8px",
                  width: "100%",
                  height: "100%",
                  padding: "12px",
                  background: "rgba(0,0,0,0.1)",
                  borderRadius: "12px",
                  cursor: "pointer",
                  gridColumn: "span 2", // ocupa dos columnas para quedar debajo
                }}
                title="Ver sets jugados"
                onClick={() => setShowSets(true)}
              >
                {normalizedMesaSets.length > 0 ? (
                  normalizedMesaSets.map((set, i) => (
                    <div
                      key={`set-${i}-${set.playerId}`}
                      style={{
                        background: "rgba(255,255,255,0.1)",
                        borderRadius: "8px",
                        padding: "6px",
                        marginBottom: "8px",
                      }}
                    >
                      <div
                        style={{
                          fontWeight: "bold",
                          marginBottom: "4px",
                          color: "#fff",
                        }}
                      >
                        {set.playerName || `Jugador ${set.playerId}`}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: "4px",
                          flexWrap: "wrap",
                        }}
                      >
                        {set.cards.map((c) => (
                          <Card key={c.id} label={c.label} w={70} h={100} />
                        ))}
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ opacity: 0.5, fontStyle: "italic" }}>
                    No hay sets jugados
                  </div>
                )}
              </div>
            </aside>
            <section
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                height: "100%",
                gap: "12px",
                justifyContent: "flex-end",
                flexGrow: 2,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                  alignItems: "center",
                }}
              >
                <TableCenter
                  remainingDeck={remainingDeck}
                  mesaSets={mesaSets}
                  onOpenSets={() => setShowSets(true)}
                  gameId={gameId}
                  playerId={playerId}
                  discardVersion={discardVersion}
                />
                <DraftView
                  draftCards={draftCards}
                  loading={draftLoading}
                  error={draftError}
                  myHand={myHand}
                  isMyTurn={isMyTurn}
                  takeDraftCard={handleTakeDraftCard}
                  draftSelected={state.draftSelected}
                  toggleDraftSelect={actions.toggleDraftSelect}
                  disableTake={inSocialDisgrace && socialDisgraceDrawCount >= 1}
                />
              </div>
              <div style={{ marginBottom: "10px" }}>
                <PlayerHand
                  hand={myHand}
                  selectedIds={selected}
                  onToggle={handleToggleSelected}
                  secrets={mySecrets}
                  showOwnSecrets={true}
                  onDescartar={handleDescartar}
                  onJugarSet={handleJugarSet}
                  onReponer={handleReponer}
                  onPassAction={() => console.log("Pasar acción")}
                  onEndTurn={onEndTurn}
                  needToFull={needToFull}
                  isMyTurn={isMyTurn}
                  loading={loading}
                  errorText={error}
                  disableDraw={disableDraw}
                  disablePass={false}
                  disableDiscard={disableDiscard}
                  disableEndTurn={disableEndTurn}
                  onSecretSelect={handleSelectMySecret}
                  selectedSecretIndex={selectedMySecretIndex}
                  revealedSecretIndexes={myRevealedSecretIndexes}
                  allowSelectRevealed={isParkerPyneSet || (pendingDetectiveCard?.type === 'HIDE_SECRET')}
                  onJugarEvent={() => onJugarEvent(null)}
                  disableJugarEvent={state.disableJugarEvent || inSocialDisgrace}
                  disableJugarSet={
                    disablePlaySet ||
                    (isPoirotOrMissMarpleSet && !secretToRevealAfterSet) ||
                    (isRequestRevealDetectiveSet.isSet && !targetPlayerForReveal) ||
                    (isParkerPyneSet && !secretToHideAfterSet)
                  }
                  hasSecretToReveal={secretToRevealAfterSet !== null}
                  playSetButtonText={
                    secretToRevealAfterSet !== null 
                      ? "Jugar Set y Revelar Secreto"
                      : secretToHideAfterSet !== null
                      ? "Jugar Parker Pyne y Ocultar Secreto"
                      : targetPlayerForReveal !== null
                      ? `Solicitar Revelación a ${opponents.find(p => p.id === targetPlayerForReveal)?.name || 'jugador'}`
                      : "Jugar Set"
                  }
                />
              </div>
            </section>
            <aside
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                paddingTop: "12px",
                width: "27%",
              }}
            >
              <p></p>
            </aside>
          </main>

          {/* Rivales: fila horizontal fija en la parte superior */}
          {opponents.length > 0 && (
            <div
              style={{
                position: "absolute",
                top: 12,
                left: "50%",
                transform: "translateX(-50%)",
                display: "flex",
                gap: 24,
                alignItems: "flex-start",
                zIndex: 5,
              }}
            >
              {opponents.map((p, idx) => (
                <OpponentHud
                  key={p.id ?? idx}
                  player={p}
                  rot={0}
                  isTurn={p.name === currentPlayerName}
                  onSecretSelect={handleSelectOpponentSecret}
                  selectedSecret={selectedOpponentSecret}
                  onPlayerSelect={handleSelectOpponent}
                  selectedPlayerId={selectedOpponentId}
                  murdererInfo={murdererInfo}
                  accompliceInfo={accompliceInfo}
                  goldenSecret={goldenSecret}
                />
              ))}
            </div>
          )}

          {/* Mensaje de ayuda para Poirot/Miss Marple */}
          {isPoirotOrMissMarpleSet && selected.length > 0 && !secretToRevealAfterSet && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(233, 30, 99, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(233, 30, 99, 0.6)",
                zIndex: 1500,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              Selecciona un secreto de un rival para revelar
            </div>
          )}
          
          {/* Mensaje de ayuda para Parker Pyne */}
          {isParkerPyneSet && selected.length > 0 && !secretToHideAfterSet && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(218, 165, 32, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(218, 165, 32, 0.6)",
                zIndex: 1500,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              Selecciona un secreto REVELADO (tuyo o de un rival) para ocultarlo
            </div>
          )}
          
          {/* Mensaje de ayuda para detectives REQUEST_REVEAL */}
          {isRequestRevealDetectiveSet.isSet && selected.length > 0 && !targetPlayerForReveal && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(76, 175, 80, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(76, 175, 80, 0.6)",
                zIndex: 1500,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              🕵️ Selecciona un jugador rival haciendo clic en su nombre
            </div>
          )}
          
          {/* Mensaje cuando hay carta detective REVEAL_SECRET pendiente de agregar */}
          {pendingDetectiveCard && pendingDetectiveCard.type === 'REVEAL_SECRET' && !secretToRevealAfterSet && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(233, 30, 99, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(233, 30, 99, 0.6)",
                zIndex: 1501,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              🔍 Ahora selecciona el secreto que quieres revelar con {pendingDetectiveCard.cardId}
            </div>
          )}
          
          {/* Mensaje cuando hay carta detective REQUEST_REVEAL pendiente de agregar */}
          {pendingDetectiveCard && pendingDetectiveCard.type === 'REQUEST_REVEAL' && !selectedOpponentId && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(76, 175, 80, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(76, 175, 80, 0.6)",
                zIndex: 1501,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              🕵️ Ahora selecciona un jugador rival haciendo clic en su nombre para solicitar revelación
            </div>
          )}
          
          {/* Mensaje cuando hay Parker Pyne (HIDE_SECRET) pendiente de agregar */}
          {pendingDetectiveCard && pendingDetectiveCard.type === 'HIDE_SECRET' && !secretToHideAfterSet && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(156, 39, 176, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(156, 39, 176, 0.6)",
                zIndex: 1501,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              🔒 Ahora selecciona un secreto REVELADO que quieres ocultar con Parker Pyne
            </div>
          )}

          {/* 🎭 Mensaje cuando hay Ariadne Oliver pendiente (el dueño del set debe elegir secreto) */}
          {ariadneRevealRequest && selectedMySecretIndex === null && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(156, 39, 176, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(156, 39, 176, 0.6)",
                zIndex: 1501,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
                lineHeight: "1.5",
              }}
            >
              🎭 {ariadneRevealRequest.requesterName} agregó Ariadne Oliver a tu set<br />
              Selecciona uno de TUS secretos para revelar
            </div>
          )}

          {/* Contenedor de botones flotantes */}
          {(selectedMySecretIndex !== null ||
            selectedOpponentSecretData || // Usamos la nueva variable
            selectedOpponentId ||
            pendingDetectiveCard ||
            justAddedRequestRevealCard) && ( // Mostrar también cuando se acaba de agregar carta REQUEST_REVEAL
            <div
              style={{
                position: "absolute",
                bottom: 24,
                left: "50%",
                transform: "translateX(-50%)",
                display: "flex",
                gap: 12,
                zIndex: 1000,
              }}
            >
              {/* Botón: Revelar mi Secreto (se queda igual) */}
              {selectedMySecretIndex !== null && (
                <button
                  onClick={handleRevealMySecret}
                  style={{
                    padding: "10px 18px",
                    background: "linear-gradient(135deg, #1e88e5, #1565c0)",
                    color: "white",
                    border: "2px solid rgba(30, 136, 229, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "14px",
                    fontWeight: 600,
                    boxShadow: "0 4px 12px rgba(30, 136, 229, 0.4)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(30, 136, 229, 0.6)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(30, 136, 229, 0.4)";
                  }}
                >
                  {revealRequestFrom
                    ? `Revelar Secreto Pedido por ${revealRequestFrom.requesterName}`
                    : "Revelar mi Secreto"}
                </button>
              )}

              {/* Botón: Revelar Secreto de Rival (SI NO está revelado) */}
              {/* Solo mostrar si NO es un set de Poirot/Miss Marple con cartas seleccionadas */}
              {selectedOpponentSecretData &&
                !selectedOpponentSecretData.isRevealed && 
                !isPoirotOrMissMarpleSet && 
                !pendingDetectiveCard && ( // No mostrar si hay carta detective pendiente
                  <button
                    onClick={handleRevealOpponentSecret}
                    style={{
                      padding: "10px 18px",
                      background: "linear-gradient(135deg, #1e88e5, #1565c0)", // Azul
                      color: "white",
                      border: "2px solid rgba(30, 136, 229, 0.5)",
                      borderRadius: "10px",
                      cursor: "pointer",
                      fontSize: "14px",
                      fontWeight: 600,
                      boxShadow: "0 4px 12px rgba(30, 136, 229, 0.4)",
                      transition: "all 0.2s",
                      whiteSpace: "nowrap",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = "translateY(-2px)";
                      e.currentTarget.style.boxShadow =
                        "0 6px 16px rgba(30, 136, 229, 0.6)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = "translateY(0)";
                      e.currentTarget.style.boxShadow =
                        "0 4px 12px rgba(30, 136, 229, 0.4)";
                    }}
                  >
                    Revelar Secreto de{" "}
                    {selectedOpponentSecretData.opponentName ?? "Rival"}
                  </button>
                )}
              
              {/* Botón: Agregar Carta Detective REVEAL_SECRET y Revelar Secreto */}
              {pendingDetectiveCard && pendingDetectiveCard.type === 'REVEAL_SECRET' && secretToRevealAfterSet && (
                <button
                  onClick={handleConfirmAddDetectiveCard}
                  style={{
                    padding: "12px 20px",
                    background: "linear-gradient(135deg, #e91e63, #c2185b)",
                    color: "white",
                    border: "2px solid rgba(233, 30, 99, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "15px",
                    fontWeight: 700,
                    boxShadow: "0 4px 12px rgba(233, 30, 99, 0.6)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                    animation: "pulse-pink 2s ease-in-out infinite",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px) scale(1.05)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(233, 30, 99, 0.8)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0) scale(1)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(233, 30, 99, 0.6)";
                  }}
                >
                  🔍 Agregar {pendingDetectiveCard.cardId} y Revelar Secreto
                </button>
              )}
              
              {/* Botón: Agregar Carta Detective REQUEST_REVEAL y Solicitar Revelación */}
              {pendingDetectiveCard && pendingDetectiveCard.type === 'REQUEST_REVEAL' && selectedOpponentId && (
                <button
                  onClick={handleConfirmAddRequestRevealCard}
                  style={{
                    padding: "12px 20px",
                    background: "linear-gradient(135deg, #4caf50, #388e3c)",
                    color: "white",
                    border: "2px solid rgba(76, 175, 80, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "15px",
                    fontWeight: 700,
                    boxShadow: "0 4px 12px rgba(76, 175, 80, 0.6)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                    animation: "pulse-green 2s ease-in-out infinite",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px) scale(1.05)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(76, 175, 80, 0.8)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0) scale(1)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(76, 175, 80, 0.6)";
                  }}
                >
                  🕵️ Agregar {pendingDetectiveCard.cardId} y Solicitar Revelación a {opponents.find(p => p.id === selectedOpponentId)?.name || 'jugador'}
                </button>
              )}
              
              {/* Botón: Agregar Parker Pyne (HIDE_SECRET) y Ocultar Secreto */}
              {pendingDetectiveCard && pendingDetectiveCard.type === 'HIDE_SECRET' && secretToHideAfterSet && (
                <button
                  onClick={handleConfirmAddParkerPyneCard}
                  style={{
                    padding: "12px 20px",
                    background: "linear-gradient(135deg, #9c27b0, #7b1fa2)",
                    color: "white",
                    border: "2px solid rgba(156, 39, 176, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "15px",
                    fontWeight: 700,
                    boxShadow: "0 4px 12px rgba(156, 39, 176, 0.6)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                    animation: "pulse-purple 2s ease-in-out infinite",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px) scale(1.05)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(156, 39, 176, 0.8)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0) scale(1)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(156, 39, 176, 0.6)";
                  }}
                >
                  🔒 Agregar Parker Pyne y Ocultar Secreto
                </button>
              )}

              {/* 🎭 Botón: Agregar Ariadne Oliver con revelación del secreto del dueño del set */}
              {ariadneRevealRequest && selectedMySecretIndex !== null && (
                <button
                  onClick={handleConfirmAddAriadneCard}
                  style={{
                    padding: "12px 20px",
                    background: "linear-gradient(135deg, #9c27b0, #7b1fa2)",
                    color: "white",
                    border: "2px solid rgba(156, 39, 176, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "15px",
                    fontWeight: 700,
                    boxShadow: "0 4px 12px rgba(156, 39, 176, 0.6)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                    animation: "pulse-purple 2s ease-in-out infinite",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px) scale(1.05)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(156, 39, 176, 0.8)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0) scale(1)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(156, 39, 176, 0.6)";
                  }}
                >
                  🎭 Revelar mi Secreto por Ariadne Oliver
                </button>
              )}
              {/* Botón: Robar Secreto de Rival (SI SÍ está revelado) */}
              {selectedOpponentSecretData &&
                selectedOpponentSecretData.isRevealed && (
                  <button
                    onClick={handleStealRevealedSecretClick}
                    style={{
                      padding: "10px 18px",
                      background:
                        "linear-gradient(135deg, #380c61ff, #4e0a6dff)",
                      color: "white",
                      border: "2px solid rgba(67, 11, 99, 0.5)",
                      borderRadius: "10px",
                      cursor: "pointer",
                      fontSize: "14px",
                      fontWeight: 600,
                      boxShadow: "0 4px 12px rgba(112, 32, 158, 0.62)",
                      transition: "all 0.2s",
                      whiteSpace: "nowrap",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = "translateY(-2px)";
                      e.currentTarget.style.boxShadow =
                        "0 6px 16px rgba(112, 32, 158, 0.8)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = "translateY(0)";
                      e.currentTarget.style.boxShadow =
                        "0 4px 12px rgba(112, 32, 158, 0.62)";
                    }}
                  >
                    Robar Secreto de{" "}
                    {selectedOpponentSecretData.opponentName ?? "Rival"}
                  </button>
                )}
              
              {/* Botón: Activar efecto REQUEST_REVEAL después de agregar carta al set */}
              {justAddedRequestRevealCard && (
                <button
                  onClick={async () => {
                    try {
                      console.log("🎯 Activando efecto REQUEST_REVEAL:", justAddedRequestRevealCard);
                      
                      // Seleccionar el target player
                      await secretService.selectTarget({
                        game_id: gameId,
                        player_id: Number(playerId),
                        target_id: Number(justAddedRequestRevealCard.targetPlayerId)
                      });
                      
                      console.log("✅ Efecto REQUEST_REVEAL activado exitosamente");
                      
                      // Limpiar estados
                      setJustAddedRequestRevealCard(null);
                      setTargetPlayerForReveal(null);
                    } catch (err) {
                      console.error("Error al activar efecto REQUEST_REVEAL:", err);
                    }
                  }}
                  style={{
                    padding: "12px 20px",
                    background: "linear-gradient(135deg, #4caf50, #388e3c)",
                    color: "white",
                    border: "2px solid rgba(76, 175, 80, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "15px",
                    fontWeight: 700,
                    boxShadow: "0 4px 12px rgba(76, 175, 80, 0.6)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                    animation: "pulse-green 2s ease-in-out infinite",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px) scale(1.05)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(76, 175, 80, 0.8)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0) scale(1)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(76, 175, 80, 0.6)";
                  }}
                >
                  🕵️ Solicitar Revelación de {justAddedRequestRevealCard.cardName} a {opponents.find(p => p.id === justAddedRequestRevealCard.targetPlayerId)?.name || 'jugador'}
                </button>
              )}

              
            </div>
          )}

          {/* --- (2/3) MODAL DE VOTACIÓN (PARA TODOS) --- */}
          <PointSuspicionVoteModal
            show={isVoting}
            title={`"${eventPlayerName}" jugó "Point your Suspicions"`}
            message="¡Debes votar por un sospechoso! (No puedes votarte a ti mismo)"
            // Filtramos al jugador actual de la lista de votables
            players={opponents.filter((p) => p.id.toString() !== playerId)}
            onVote={(votedId) => handleVoteSubmit(votedId)}
            // No permitimos cancelar la votación desde la UI del jugador
            onCancel={null}
            waitingMessage={hasVoted ? waitMessage : null}
            votingProgress={votingProgress}
          />

          {/* --- (3/3) MODAL DE REVELACIÓN (SOLO PARA SOSPECHOSO) --- */}
          {/* Reutilizamos OneMoreSecretModal si es un wrapper, o creamos uno */}
          <OneMoreSecretModal
            show={showSecretRevealModal}
            title="¡Eres el Sospechoso!"
            message="Debes revelar uno de tus secretos para finalizar el evento."
            onClose={() => {
              /* No debería poder cerrarse sin elegir */
            }}
          >
            {/* Pasamos el manager de secretos en "modo selección" */}
            <div style={{ marginTop: "20px" }}>
              <SecretsManager
                isSelectionMode={true} // Prop para habilitar modo selección
                onSecretSelect={(secretIndex) =>
                  handleSecretRevealSubmit(secretIndex)
                }
                // Pasamos solo los secretos del jugador actual
                secrets={mySecrets}
                revealedIndexes={myRevealedSecretIndexes}
                showOwner={false} // No necesitamos mostrar el dueño
              />
            </div>
          </OneMoreSecretModal>

          

          {showTurnEnded && (
            <div className="turn-ended-overlay">
              <div className="turn-ended-message">
                <h2>¡Finalizaste tu turno!</h2>
              </div>
            </div>
          )}

          <EndOverlay
            visible={showEndOverlay || finished}
            winner={endGameWinner || winner}
            reason={endGameReason || victoryType}
            onBackToLobby={goToGameList}
          />

          {/* Modal de sets jugados */}
          {showSets && (
            <div
              onClick={() => setShowSets(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0,0,0,0.7)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 100,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#1b1b1b",
                  color: "#fff",
                  width: "82%",
                  maxWidth: "1100px",
                  maxHeight: "80vh",
                  borderRadius: "12px",
                  overflowY: "auto",
                  padding: "20px",
                  boxShadow: "0 10px 30px rgba(0,0,0,.5)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "10px",
                  }}
                >
                  <h2 style={{ margin: 0 }}>Sets jugados</h2>
                  <button
                    onClick={() => setShowSets(false)}
                    style={{
                      background: "#333",
                      color: "#fff",
                      border: "none",
                      borderRadius: "8px",
                      padding: "6px 10px",
                      cursor: "pointer",
                    }}
                  >
                    Cerrar
                  </button>
                </div>

                <PlayedSets
                  grouped={state.playedSetsGrouped}
                  allSets={state.playedSets}
                  loading={state.playedSetsLoading}
                  error={state.playedSetsError}
                  currentPlayerId={Number(playerId)}
                  onStealSet={actions.onStealSet}
                  playerHand={state.myHand}
                  onAddCard={(setInfo) => setSetToAddCard(setInfo)}
                />
              </div>

              {setToAddCard && (
                <div
                  onClick={() => setSetToAddCard(null)}
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "rgba(0,0,0,0.6)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    zIndex: 200,
                  }}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      background: "#1b1b1b",
                      padding: "20px",
                      borderRadius: "10px",
                      width: "600px",
                      maxHeight: "80vh",
                      overflowY: "auto",
                      color: "white",
                      position: "relative",
                    }}
                  >
                    <h3>Seleccioná una carta para agregar al set</h3>
                    
                    <div
                      style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}
                    >
                      {myHand.map((card) => {
                        return (
                          <button
                            key={card.id}
                            onClick={() => {
                              handleConfirmAddCard(setToAddCard, card);
                            }}
                            style={{
                              background: "#333",
                              color: "#fff",
                              padding: "10px 14px",
                              border: "1px solid #555",
                              borderRadius: "6px",
                              cursor: "pointer",
                            }}
                          >
                            {card.t}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      onClick={() => setSetToAddCard(null)}
                      style={{
                        marginTop: "15px",
                        background: "#444",
                        color: "#fff",
                        padding: "6px 10px",
                        border: "none",
                        borderRadius: "8px",
                        cursor: "pointer",
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {state.eventToPlay && (state.eventToPlay.t === "Dead Card Folly" || state.eventToPlay.t === "Dead card folly") && deadCardFollyPhase !== "card_selection" && (
            <div className="modal-overlay" style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(0, 0, 0, 0.8)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 200
            }}>
              <div className="modal-content" style={{
                background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)",
                color: "#fff",
                padding: "30px 40px",
                borderRadius: "16px",
                border: "2px solid #0f3460",
                boxShadow: "0 8px 32px rgba(0, 0, 0, 0.5)",
                maxWidth: "500px",
                textAlign: "center"
              }}>
                <h3 style={{
                  fontSize: "24px",
                  marginBottom: "15px",
                  color: "#e94560",
                  textShadow: "0 2px 4px rgba(0,0,0,0.3)"
                }}>
                  💀 Dead Card Folly
                </h3>
                <p style={{
                  fontSize: "16px",
                  marginBottom: "25px",
                  lineHeight: "1.5",
                  color: "#ddd"
                }}>
                  Todos los jugadores deben pasar una carta.<br />
                  <strong>Elige la dirección:</strong>
                </p>
                <div style={{ display: "flex", gap: "15px", justifyContent: "center" }}>
                  <button onClick={async () => {
                    try {
                      console.log("🎯 Enviando dirección: left");
                      const response = await onJugarEvent({ direction: "left" });
                      console.log("📦 Respuesta del backend:", response);
                      
                      // Activar inmediatamente la fase de selección para el jugador activo
                      setDeadCardFollyDirection("left");
                      setDeadCardFollyPhase("card_selection");
                      
                      // El WebSocket se encargará de notificar a los demás jugadores
                    } catch (error) {
                      console.error("❌ Error al enviar dirección:", error);
                      alert("Error al jugar la carta: " + (error.message || "Error desconocido"));
                    }
                  }} style={{
                    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                    color: "#fff",
                    padding: "12px 24px",
                    fontSize: "16px",
                    border: "none",
                    borderRadius: "8px",
                    cursor: "pointer",
                    transition: "transform 0.2s, box-shadow 0.2s",
                    fontWeight: "bold"
                  }} onMouseOver={(e) => {
                    e.currentTarget.style.transform = "scale(1.05)";
                    e.currentTarget.style.boxShadow = "0 4px 20px rgba(102, 126, 234, 0.5)";
                  }} onMouseOut={(e) => {
                    e.currentTarget.style.transform = "scale(1)";
                    e.currentTarget.style.boxShadow = "none";
                  }}>
                    ⬅️ Izquierda
                  </button>
                  <button onClick={async () => {
                    try {
                      console.log("🎯 Enviando dirección: right");
                      const response = await onJugarEvent({ direction: "right" });
                      console.log("📦 Respuesta del backend:", response);
                      
                      // Activar inmediatamente la fase de selección para el jugador activo
                      setDeadCardFollyDirection("right");
                      setDeadCardFollyPhase("card_selection");
                      
                      // El WebSocket se encargará de notificar a los demás jugadores
                    } catch (error) {
                      console.error("❌ Error al enviar dirección:", error);
                      alert("Error al jugar la carta: " + (error.message || "Error desconocido"));
                    }
                  }} style={{
                    background: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
                    color: "#fff",
                    padding: "12px 24px",
                    fontSize: "16px",
                    border: "none",
                    borderRadius: "8px",
                    cursor: "pointer",
                    transition: "transform 0.2s, box-shadow 0.2s",
                    fontWeight: "bold"
                  }} onMouseOver={(e) => {
                    e.currentTarget.style.transform = "scale(1.05)";
                    e.currentTarget.style.boxShadow = "0 4px 20px rgba(245, 87, 108, 0.5)";
                  }} onMouseOut={(e) => {
                    e.currentTarget.style.transform = "scale(1)";
                    e.currentTarget.style.boxShadow = "none";
                  }}>
                    Derecha ➡️
                  </button>
                </div>
                <button onClick={() => {
                  cancelEvent();
                  setDeadCardFollyPhase(null);
                  setDeadCardFollyDirection(null);
                }} style={{
                  marginTop: "20px",
                  background: "#444",
                  color: "#fff",
                  padding: "8px 16px",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer",
                  fontSize: "14px"
                }}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Modal de selección de carta para Dead Card Folly */}
          {deadCardFollyPhase === "card_selection" && deadCardFollyDirection && (
            <DeadCardFollyModal
              myHand={myHand}
              direction={deadCardFollyDirection}
              onConfirm={async (cardIndex) => {
                setSelectedCardForDeadCardFolly(cardIndex);
                
                // Enviar selección individual al backend
                try {
                  const response = await gameService.playEventCard({
                    gameId: gameId,
                    playerId: playerId,
                    cardName: "Dead Card Folly",
                    extraData: {
                      direction: deadCardFollyDirection,
                      card_index: cardIndex  // Enviar solo el índice del jugador actual
                    }
                  });
                  
                  console.log("✅ Selección enviada al backend:", response);
                  
                  // Si la respuesta indica que todos ya seleccionaron, limpiar estados
                  if (response?.effect_applied?.phase === "card_swap") {
                    console.log("✅ Todos han seleccionado, intercambio completado");
                    setDeadCardFollyPhase(null);
                    setDeadCardFollyDirection(null);
                    setSelectedCardForDeadCardFolly(null);
                    await loadCards(true);
                  } else {
                    // Aún esperando que otros seleccionen
                    console.log("⏳ Esperando selecciones de otros jugadores");
                    setWaitingRevealMessage(
                      `Esperando selecciones (${response?.effect_applied?.players_selected || 1}/${response?.effect_applied?.total_players || "?"})`
                    );
                    
                    // El modal se cierra pero el estado se mantiene para que el WS pueda reaccionar
                    setDeadCardFollyPhase("waiting");
                  }
                } catch (error) {
                  console.error("Error al enviar carta seleccionada:", error);
                  alert("Error al enviar la carta: " + (error.message || "Error desconocido"));
                }
              }}
              onCancel={() => {
                setDeadCardFollyPhase(null);
                setDeadCardFollyDirection(null);
                setSelectedCardForDeadCardFolly(null);
              }}
            />
          )}

          {/*Modal del gestor de secretos */}
          {showSecretsManager && (
            <SecretsManager
              gameId={gameId}
              playerId={playerId}
              onClose={() => setShowSecretsManager(false)}
              revealRequestFrom={revealRequestFrom}
              onRevealRequestComplete={() => {
                setRevealRequestFrom(null);
                setRequestedRevealMessage(null);
              }}
            />
          )}

          {/* Animación de revelación de rol */}
          {showRoleReveal && (
            <RoleReveal
              myRole={myRole}
              murdererInfo={murdererInfo}
              accompliceInfo={accompliceInfo}
              totalPlayers={playersList.length}
              onClose={() => setShowRoleReveal(false)}
            />
          )}

          {/* Modal de confirmación: Revelar mi secreto */}
          {showConfirmRevealMySecret && (
            <div
              onClick={() => setShowConfirmRevealMySecret(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#2b0a0a",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #8b0000",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  ¿Revelar tu secreto?
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  ¿Estás seguro de que quieres revelar tu secreto{" "}
                  <strong>{mySecrets[selectedMySecretIndex]}</strong>?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmRevealMySecret}
                    style={{
                      padding: "12px 24px",
                      background: "#28a745",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#218838")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#28a745")
                    }
                  >
                    Sí, revelar
                  </button>
                  <button
                    onClick={() => setShowConfirmRevealMySecret(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal de confirmación: Revelar secreto solicitado por otro jugador */}
          {showConfirmRevealRequested && revealRequestFrom && (
            <div
              onClick={() => setShowConfirmRevealRequested(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#2b0a0a",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #8b0000",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  Revelar secreto solicitado
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  <strong>{revealRequestFrom.requesterName}</strong> te pidió que reveles un secreto.
                  <br />
                  ¿Revelar <strong>{mySecrets[selectedMySecretIndex]}</strong>?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmRevealRequested}
                    style={{
                      padding: "12px 24px",
                      background: "#28a745",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#218838")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#28a745")
                    }
                  >
                    Sí, revelar
                  </button>
                  <button
                    onClick={() => setShowConfirmRevealRequested(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal de confirmación: Revelar secreto específico de rival */}
          {showConfirmRevealOpponentSecret && selectedOpponentSecret && (
            <div
              onClick={() => setShowConfirmRevealOpponentSecret(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#2b0a0a",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #8b0000",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  ¿Revelar secreto del rival?
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  ¿Estás seguro de que quieres revelar el secreto{" "}
                  <strong>#{selectedOpponentSecret.index + 1}</strong> de{" "}
                  <strong>
                    {opponents.find(
                      (p) =>
                        String(p.id) ===
                        String(selectedOpponentSecret.opponentId)
                    )?.name ?? "este jugador"}
                  </strong>
                  ?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmRevealOpponentSecret}
                    style={{
                      padding: "12px 24px",
                      background: "#28a745",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#218838")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#28a745")
                    }
                  >
                    Sí, revelar
                  </button>
                  <button
                    onClick={() => setShowConfirmRevealOpponentSecret(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal de confirmación: Pedir revelar secreto */}
          {showConfirmRevealRequest && (
            <div
              onClick={() => setShowConfirmRevealRequest(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#2b0a0a",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #8b0000",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  ¿Estás seguro?
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  ¿Quieres pedirle a{" "}
                  <strong>
                    {opponents.find(
                      (p) => String(p.id) === String(selectedOpponentId)
                    )?.name ?? "este jugador"}
                  </strong>{" "}
                  que revele uno de sus secretos?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmRevealRequest}
                    style={{
                      padding: "12px 24px",
                      background: "#28a745",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#218838")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#28a745")
                    }
                  >
                    Sí, pedir revelar
                  </button>
                  <button
                    onClick={() => setShowConfirmRevealRequest(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {showConfirmStealRevealedSecret && selectedOpponentSecretData && (
            <div
              onClick={() => setShowConfirmStealRevealedSecret(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#330841ff",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #781092ff",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  ¿Robar Secreto Revelado?
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  ¿Estás seguro de que quieres robar el secreto{" "}
                  <strong>
                    "{selectedOpponentSecretData.type ?? "Secret"}"
                  </strong>{" "}
                  de{" "}
                  <strong>
                    {selectedOpponentSecretData.opponentName ?? "este jugador"}
                  </strong>
                  ?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmStealSecret}
                    style={{
                      padding: "12px 24px",
                      background: "#9012afff", // Color confirmar morado
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#6a0997ff")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#9012afff")
                    }
                  >
                    Sí, robar secreto
                  </button>
                  <button
                    onClick={() => setShowConfirmStealRevealedSecret(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal de confirmación: pasar una carta al rival  */}
          {showConfirmPassHandCard && (
            <div
              onClick={() => setShowConfirmPassHandCard(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#2f240a",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #f57f17",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  ¿Pasar Carta al rival?
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  ¿Estás seguro de que quieres pasar una carta a la mano de{" "}
                  <strong>
                    {opponents.find(
                      (p) => String(p.id) === String(selectedOpponentId)
                    )?.name ?? "este jugador"}
                  </strong>
                  ?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmPassHandCard}
                    style={{
                      padding: "12px 24px",
                      background: "#f57f17",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#e65100")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#f57f17")
                    }
                  >
                    Sí, pasar carta
                  </button>
                  <button
                    onClick={() => setShowConfirmPassHandCard(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Selector de Detective para REQUEST_REVEAL_SECRET */}
          {showDetectiveSelector && (
            <div
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: "rgba(0, 0, 0, 0.7)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 9999,
              }}
              onClick={handleCancelDetectiveEffect}
            >
              <div onClick={(e) => e.stopPropagation()}>
                <DetectiveTargetSelector
                  opponents={opponents}
                  onSelect={handleSelectDetectiveTarget}
                  selectedId={selectedTargetId}
                  onConfirm={handleConfirmDetectiveEffect}
                  loading={false}
                  message={detectiveEffectMessage}
                />
              </div>
            </div>
          )}

          {state.showDiscardModal && (
            <DiscardModal
              gameId={gameId}
              playerId={playerId}
              n={5}
              pickMode={true}
              onClose={() => actions.setShowDiscardModal(false)}
              onPick={actions.handlePickDiscardCard}
            />
          )}

          {/* Modales para "And then there was one more..." */}
          {showOneMoreSecretModal && oneMoreSecretsData && (
            <>
              {console.log("📋 Renderizando OneMoreSecretModal", {
                show: showOneMoreSecretModal,
                oneMoreSecretsData,
                playersListLength: playersList?.length,
              })}
              <OneMoreSecretModal
                show={showOneMoreSecretModal}
                allPlayersSecrets={oneMoreSecretsData}
                playersList={playersList}
                onSelectSecret={handleSecretSelected}
                onCancel={handleCancelOneMoreSecret}
              />
            </>
          )}

          {showPlayerSelectionModal && selectedSecretForOneMore && (
            <PlayerSelectionModal
              show={showPlayerSelectionModal}
              title="Seleccioná un jugador para revelar su secreto"
              message={
                selectedSecretForOneMore
                  ? `Secreto seleccionado: ${
                      (selectedSecretForOneMore.secretCard &&
                        (selectedSecretForOneMore.secretCard.type ||
                          selectedSecretForOneMore.secretCard.value)) ||
                      "secreto"
                    }`
                  : undefined
              }
              // Pasamos la lista con el jugador actual filtrado
              players={
                Array.isArray(playersList)
                  ? playersList.filter((p) => String(p.id) !== String(playerId))
                  : []
              }
              onSelectPlayer={handlePlayerSelected}
              onCancel={handleCancelOneMoreSecret}
            />
          )}
        </div>
      </div>

      {/* Notificación de secreto revelado */}
      {revealNotification && (
        <SecretRevealNotification
          playerName={revealNotification.playerName}
          secret={revealNotification.secret}
          isMurderer={revealNotification.isMurderer}
          isAccomplice={revealNotification.isAccomplice}
          isSocialDisgrace={revealNotification.isSocialDisgrace}
          onComplete={() => setRevealNotification(null)}
        />
      )}

      {/* Mensaje flotante: Esperando revelación de secreto */}
      {waitingRevealMessage && (
        <div
          style={{
            position: "fixed",
            top: "20px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(30, 136, 229, 0.95)",
            color: "white",
            padding: "16px 32px",
            borderRadius: "12px",
            fontSize: "16px",
            fontWeight: "bold",
            boxShadow: "0 8px 24px rgba(30, 136, 229, 0.6)",
            zIndex: 2000,
            border: "2px solid rgba(255, 255, 255, 0.3)",
            animation: "pulse 2s infinite",
          }}
        >
          🕵️ {waitingRevealMessage}
        </div>
      )}

      {/* Mensaje flotante: Te solicitaron revelar secreto */}
      {requestedRevealMessage && (
        <div
          style={{
            position: "fixed",
            top: "20px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(233, 30, 99, 0.95)",
            color: "white",
            padding: "16px 32px",
            borderRadius: "12px",
            fontSize: "16px",
            fontWeight: "bold",
            boxShadow: "0 8px 24px rgba(233, 30, 99, 0.6)",
            zIndex: 2000,
            border: "2px solid rgba(255, 255, 255, 0.3)",
            animation: "pulse 2s infinite",
          }}
        >
          🔍 {requestedRevealMessage}
        </div>
      )}
    </div>
  );
}
=======
import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "../styles/mesa.css";

import { useMesaGame } from "../hooks/useMesaGame.js";
import { useSetEffects } from "../hooks/useSetEffects.js";
import { EFFECT_TYPES } from "../config/detectiveEffects.js";
import TableCenter from "../components/TableCenter.jsx";
import PlayerHand from "../components/mesa/PlayerHand.jsx";
import DraftView from "../components/DraftView.jsx";
import OpponentHud from "../components/mesa/OpponentHud.jsx";
import TurnBadge from "../components/mesa/TurnBadge.jsx";
import EndOverlay from "../components/mesa/EndOverlay.jsx";
import PlayedSets from "../components/mesa/PlayedSets.jsx";
import SecretsManager from "../components/SecretsManager.jsx";
import SecretRevealNotification from "../components/mesa/SecretRevealNotification.jsx";
import RoleInfo from "../components/mesa/RoleInfo.jsx";
import RoleReveal from "../components/mesa/RoleReveal.jsx";
import DetectiveTargetSelector from "../components/DetectiveTargetSelector.jsx";
import secretService from "../services/secretService.js";
import { gameService, handService } from "../services/apiService.js";
import Card from "../components/Card.jsx";
import WSService from "../services/WSService.js";
import DiscardModal from "../components/mesa/DiscardModal.jsx";
import OneMoreSecretModal from "../components/mesa/OneMoreSecretModal.jsx";
import PlayerSelectionModal from "../components/mesa/PlayerSelectionModal.jsx";
import CardsOffTheTableModal from "../components/mesa/CardsOffTheTableModal.jsx";

export default function Mesa({ gameId: gameIdProp, playerId: playerIdProp }) {
  const { game_id: gUrl, player_id: pUrl, partidaId, jugadorId } = useParams();
  const navigate = useNavigate();

  const firstFinite = (...vals) => {
    for (const v of vals) {
      const n = v == null ? NaN : Number(v);
      if (Number.isFinite(n)) return n;
    }
    return NaN;
  };

  const gameId =
    String(
      gameIdProp ??
        gUrl ??
        partidaId ??
        localStorage.getItem("partida_id") ??
        ""
    ) || "";
  const playerId = firstFinite(
    playerIdProp,
    pUrl,
    jugadorId,
    Number(localStorage.getItem("player_id"))
  );

  if (!gameId || !Number.isFinite(playerId)) {
    return <div style={{ padding: 20 }}>⚠️ Falta gameId o playerId</div>;
  }


  const { state, actions, helpers } = useMesaGame({ gameId, playerId });
  const {
    myHand,
    selected,
    setSelected,
    remainingDeck,
    finished,
    winner,
    currentPlayerName,
    isMyTurn,
    loading,
    error,
    mesaSets,
    draftCards,
    draftLoading,
    draftError,
    mySecrets,
    showTurnEnded,
    myRole,
    murdererInfo,
    accompliceInfo,
    allPlayersSecrets,
    discardVersion,
    // Estados de la carta 'Cards off the table'
    showCardsOffTheTableModal,
    pendingCardsOffTheTableCard,
  } = state;

  const {
    onReponer,
    onDescartar,
    onJugarSet,
    onEndTurn,
    onAddCardSet,
    addSpecificCardToSet, // Nueva función
    refreshPlayedSets,
    refreshTurnInfo,
    setDraftCards,
    loadDraftCards,
    loadAllPlayersSecrets,
    loadSecrets,
    loadCards,
    onJugarEvent, // <--- ¡Asegúrate de que esta línea exista!
    cancelEvent,
    setShowTurnEnded,
    setDiscardVersion,
    // Handlers de la carta 'Cards off the table'
    setShowCardsOffTheTableModal,
    setPendingCardsOffTheTableCard,
    handleCardsOffTheTableConfirm,
  } = actions;
  const { HAND_TARGET, normalizeCards } = helpers;

  // Debug: mostrar estado de cartas y secretos
  useEffect(() => {
    console.log("📊 Estado de Mesa:", {
      myHand: myHand?.length,
      mySecrets: mySecrets?.length,
      myRole,
      murdererInfo,
      accompliceInfo,
      allPlayersSecretsKeys: Object.keys(allPlayersSecrets || {}),
    });
  }, [
    myHand,
    mySecrets,
    myRole,
    murdererInfo,
    accompliceInfo,
    loadAllPlayersSecrets,
  ]);

  // ===== ventana grande de PlayedSets (controlada desde Mesa) =====
  const [showSets, setShowSets] = useState(false);

  //Controla el modal de secretos
  const [showSecretsManager, setShowSecretsManager] = useState(false);

  // Controla la animación de revelación de rol
  const [showRoleReveal, setShowRoleReveal] = useState(false);
  const [roleRevealShown, setRoleRevealShown] = useState(false);

  // Lista de jugadores de la partida (se carga desde el backend)
  const [playersList, setPlayersList] = useState([]);
  // selección de secreto de oponente
  const [selectedOpponentSecret, setSelectedOpponentSecret] = useState(null); // { opponentId, index }

  // Estado simple para desgracia social
  const [inSocialDisgrace, setInSocialDisgrace] = useState(false);
  // Contadores de acciones en desgracia social (se resetean al inicio del turno)
  const [socialDisgraceDrawCount, setSocialDisgraceDrawCount] = useState(0);
  const [socialDisgraceDiscardCount, setSocialDisgraceDiscardCount] =
    useState(0);

  // Estado para la notificación de secreto revelado
  const [revealNotification, setRevealNotification] = useState(null); // { playerName, secret }

  // Estados para victoria por revelar asesino
  const [murdererRevealed, setMurdererRevealed] = useState(false);
  const [murdererName, setMurdererName] = useState(null);
  const [victoryType, setVictoryType] = useState(null);

  // Estados locales para el overlay de finalización
  const [showEndOverlay, setShowEndOverlay] = useState(false);
  const [endGameWinner, setEndGameWinner] = useState(null);
  const [endGameReason, setEndGameReason] = useState(null);

  // ===== EFECTOS DE DETECTIVES =====
  const [showDetectiveSelector, setShowDetectiveSelector] = useState(false);
  const [selectedTargetId, setSelectedTargetId] = useState(null);
  const [detectiveEffectMessage, setDetectiveEffectMessage] = useState("");
  
  // Estado para guardar el jugador objetivo después de seleccionar
  const [targetPlayerForReveal, setTargetPlayerForReveal] = useState(null);
  
  // Estado para guardar solicitudes de revelación pendientes (REQUEST_REVEAL_SECRET detectives)
  const [revealRequestFrom, setRevealRequestFrom] = useState(null); // {requesterId, requesterName, selectedCards}

  // Estados para mensajes flotantes de REQUEST_REVEAL
  const [waitingRevealMessage, setWaitingRevealMessage] = useState(null); // Mensaje para quien envió la solicitud
  const [requestedRevealMessage, setRequestedRevealMessage] = useState(null); // Mensaje para quien recibe la solicitud
  const [showCardsOffTheTableAlert, setShowCardsOffTheTableAlert] = useState(false);
  const [cardsOffTheTableMsg, setCardsOffTheTableMsg] = useState("");
  const [satterthwaiteBonus, setSatterthwaiteBonus] = useState(false); // Si se jugó Satterthwaite + Wildcard
  const [goldenSecret, setGoldenSecret] = useState(null); // { playerId, secretIndex } para resaltar con borde dorado
  
  // 🎭 Estado para solicitud de Ariadne Oliver (dueño del set debe revelar secreto)
  const [ariadneRevealRequest, setAriadneRevealRequest] = useState(null); // {requesterId, requesterName, setIndex}

  // Hook para manejar efectos de detectives
  const {
    pendingEffect,
    executeInteractiveEffect,
    cancelPendingEffect
  } = useSetEffects({
    gameId,
    playerId,
    onEffectActivated: (effect) => {
      console.log("🎯 Efecto activado:", effect);
      setDetectiveEffectMessage(effect.message);
      
      // Si es un efecto que requiere seleccionar oponente
      if (effect.type === EFFECT_TYPES.REQUEST_REVEAL_SECRET) {
        setShowDetectiveSelector(true);
      }
    },
    onEffectCompleted: (result) => {
      console.log("✅ Efecto completado:", result);
      setDetectiveEffectMessage("");
      setShowDetectiveSelector(false);
      setSelectedTargetId(null);
      
      // Recargar secretos si fue un efecto de revelación
      if (result.effect?.type === EFFECT_TYPES.REQUEST_REVEAL_SECRET) {
        loadSecrets();
      }
    }
  });
  // Estados para "And then there was one more..." modal flow
  const [showOneMoreSecretModal, setShowOneMoreSecretModal] = useState(false);
  const [showPlayerSelectionModal, setShowPlayerSelectionModal] =
    useState(false);
  const [selectedSecretForOneMore, setSelectedSecretForOneMore] =
    useState(null);
  const [oneMoreSecretsData, setOneMoreSecretsData] = useState(null); // Secretos cargados específicamente para este modal

  function normalizeLabel(label) {
    if (!label) return "?";
    return label
      .replace(/_/g, " ") // reemplaza guiones bajos por espacios
      .replace(/\b\w/g, (c) => c.toUpperCase()) // capitaliza cada palabra
      .trim();
  }

  const normalizedMesaSets = mesaSets.map((set) => ({
    ...set,
    playerName: set.player_name || set.playerName || `Jugador ${set.playerId}`,
    cards: (set.cards || []).map((c) => ({
      id: c.id,
      label: normalizeLabel(c.label || c.name || c.t || c.id || "?"),
    })),
  }));

  // Resetear contadores de desgracia social al inicio del turno
  useEffect(() => {
    if (isMyTurn) {
      setSocialDisgraceDrawCount(0);
      setSocialDisgraceDiscardCount(0);
    }
  }, [isMyTurn]);

  useEffect(() => {
    if (!showSets) return;
    const onKey = (e) => e.key === "Escape" && setShowSets(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSets]);

  // Detectar cuando se juega "And then there was one more..." y abrir el modal de selección
  useEffect(() => {
    console.log(
      "🔍 useEffect OneMoreSecret - pendingCard:",
      state.pendingOneMoreSecretCard,
      "showModal:",
      showOneMoreSecretModal
    );

    const loadAndOpenModal = async () => {
      if (state.pendingOneMoreSecretCard && !showOneMoreSecretModal) {
        console.log("✅ Detectada carta One More Secret, cargando secretos...");
        // Cargar secretos directamente desde el endpoint
        try {
          const baseUrl =
            import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
          const response = await fetch(
            `${baseUrl}/player/game/${encodeURIComponent(gameId)}/players`
          );
          const playersData = await response.json();

          console.log("📊 Datos crudos del endpoint /players:", playersData);

          const secretsMap = {};
          for (const playerData of playersData) {
            const pid = playerData.id;
            console.log(
              `🔍 Procesando jugador ${pid} (${playerData.name}):`,
              playerData.secrets
            );

            const secrets = (playerData.secrets || []).map(
              (s) => s.type || s.value
            );
            const revealedIndexes = (playerData.secrets || [])
              .map((s, idx) => {
                const isRevealed = s.revealed || s.is_revealed;
                console.log(
                  `  Secreto[${idx}]: ${
                    s.type || s.value
                  }, revealed=${isRevealed}`
                );
                return isRevealed ? idx : -1;
              })
              .filter((idx) => idx !== -1);

            secretsMap[pid] = { secrets, revealedIndexes };
            console.log(
              `✅ Jugador ${pid}: ${revealedIndexes.length} secretos revelados en índices:`,
              revealedIndexes
            );
          }

          console.log("Secretos cargados para modal:", secretsMap);
          setOneMoreSecretsData(secretsMap);
          setShowOneMoreSecretModal(true);
        } catch (error) {
          console.error("Error cargando secretos para modal:", error);
        }
      }
    };

    loadAndOpenModal();
  }, [state.pendingOneMoreSecretCard, gameId, showOneMoreSecretModal]);

  // Función para cargar lista de jugadores (useCallback para poder usarla en handlers de WebSocket)
  const loadPlayers = useCallback(async () => {
    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
      const res = await fetch(
        `${baseUrl}/player/game/${encodeURIComponent(gameId)}/players`,
        {
          headers: { "X-Player-Id": String(playerId) },
        }
      );
      if (!res.ok) {
        setPlayersList([]);
        return;
      }
      const data = await res.json();
      setPlayersList(Array.isArray(data) ? data : []);
    } catch (e) {
      console.warn("No se pudieron cargar players:", e);
      setPlayersList([]);
    }
  }, [gameId, playerId]);

  // Función para recargar TODOS los secretos (propios + rivales) en tiempo real
  const reloadAllSecrets = useCallback(async () => {
    console.log("🔄 Recargando todos los secretos...");
    
    // Recargar secretos propios
    await loadSecrets();
    
    // Recargar lista de jugadores para actualizar contadores
    await loadPlayers();
    
    // Si el jugador es asesino o cómplice, recargar secretos de todos
    if (myRole === "murderer" || myRole === "accomplice") {
      const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
      try {
        const res = await fetch(
          `${baseUrl}/player/game/${encodeURIComponent(gameId)}/players`,
          {
            headers: { "X-Player-Id": String(playerId) }
          }
        );
        if (res.ok) {
          const players = await res.json();
          await loadAllPlayersSecrets(players, true); // force reload
        }
      } catch (e) {
        console.warn("No se pudieron recargar secretos de todos los jugadores:", e);
      }
    }
    
    console.log("✅ Todos los secretos recargados");
  }, [gameId, playerId, myRole, loadSecrets, loadPlayers, loadAllPlayersSecrets]);

  // Cargar lista de jugadores y refrescar periódicamente
  useEffect(() => {
    if (!gameId) return;
    
    loadPlayers();
    // Aumentar intervalo a 10 segundos para reducir carga
    const id = setInterval(loadPlayers, 10000);
    return () => {
      clearInterval(id);
    };
  }, [gameId, loadPlayers]);

  // Cargar secretos de todos los jugadores solo UNA VEZ cuando se detecta el rol
  useEffect(() => {
    if (
      (myRole === "murderer" || myRole === "accomplice") &&
      playersList.length > 0
    ) {
      console.log("🔍 Cargando secretos de todos los jugadores (única vez)");
      loadAllPlayersSecrets(playersList);
    }
    // Solo depende de myRole - se ejecuta una vez cuando el rol cambia de null a murderer/accomplice
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myRole, playersList]);

  // Mostrar animación de revelación de rol cuando se carga la información
  useEffect(() => {
    // Verificar localStorage para no mostrar si ya se mostró antes
    const revealKey = `role_reveal_shown_${gameId}_${playerId}`;
    const alreadyShown = localStorage.getItem(revealKey);

    console.log("🎬 Verificando animación de revelación:", {
      myRole,
      murdererInfo,
      accompliceInfo,
      alreadyShown,
      roleRevealShown,
    });

    if (alreadyShown || roleRevealShown) {
      return;
    }

    if (myRole && (myRole === "murderer" || myRole === "accomplice")) {
      // Mostrar animación siempre que tengamos el rol
      // El componente RoleReveal manejará si mostrar o no la fase del compañero
      console.log("✅ Mostrando animación de revelación!");
      setShowRoleReveal(true);
      setRoleRevealShown(true);
      localStorage.setItem(revealKey, "true");
    }
    // Ahora depende también de murdererInfo y accompliceInfo para reaccionar cuando lleguen
  }, [myRole, murdererInfo, accompliceInfo, gameId, playerId, roleRevealShown]);

  // Conectar WebSocket y escuchar eventos de secretos revelados
  useEffect(() => {
    if (!gameId) return;

    WSService.connect(gameId);

    // Escuchar evento de secreto revelado
    const handleSecretRevealed = (data) => {
      // Limpiar mensaje de espera si el jugador actual envió la solicitud
      setWaitingRevealMessage(null);
      
      // Si había bonus de Satterthwaite + Wildcard activo, mostrar mensaje
      if (satterthwaiteBonus) {
        console.log("🎭 Mostrando mensaje de bonus de Satterthwaite + Wildcard");
        setWaitingRevealMessage("Puedes robarle el secreto revelado");
        
        // Guardar el secreto para resaltarlo con borde dorado
        setGoldenSecret({
          playerId: data.target_player_id,
          secretIndex: data.secret_index
        });
        
        // Limpiar el bonus después de 7 segundos
        setTimeout(() => {
          setWaitingRevealMessage(null);
          setSatterthwaiteBonus(false);
          setGoldenSecret(null); // También limpiar el resaltado
        }, 7000);
      }
      
      // Si el secreto revelado pertenece al jugador actual, actualizar myRevealedSecretIndexes
      // Usar target_player_id que es quien tiene el secreto revelado
      if (String(data.target_player_id) === String(playerId)) {
        setMyRevealedSecretIndexes((prev) => {
          if (data.secret_index !== null && data.secret_index !== undefined) {
            if (!prev.includes(data.secret_index)) {
              console.log(
                `✅ Agregando índice ${data.secret_index} a mis secretos revelados`
              );
              return [...prev, data.secret_index];
            }
          }
          return prev;
        });
      }

      // Actualizar la lista de jugadores para reflejar el cambio
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (String(p.id) === String(data.target_player_id)) {
            // Actualizar el jugador cuyo secreto fue revelado
            const updatedPlayer = { ...p };

            // Asegurar que existe el array de secrets
            if (!Array.isArray(updatedPlayer.secrets)) {
              // Si no existe, crear un array basado en secretsCount
              const count = updatedPlayer.secretsCount || 3;
              updatedPlayer.secrets = Array.from(
                { length: count },
                (_, idx) => ({
                  revealed: false,
                  value: null,
                })
              );
            }

            // Marcar el secreto en el índice como revelado
            if (data.secret_index !== null && data.secret_index !== undefined) {
              updatedPlayer.secrets = updatedPlayer.secrets.map(
                (secret, idx) => {
                  if (idx === data.secret_index) {
                    // Crear un objeto con el secreto revelado
                    return {
                      revealed: true,
                      is_revealed: true,
                      visible: true,
                      status: "revealed",
                      type: data.secret,
                      value: data.secret,
                      code: data.secret,
                      name: data.secret,
                    };
                  }
                  return secret;
                }
              );
            }

            return updatedPlayer;
          }
          return p;
        });
      });

      // Forzar recarga de jugadores desde el backend para sincronizar
      setTimeout(async () => {
        try {
          const baseUrl =
            import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
          const res = await fetch(
            `${baseUrl}/player/game/${encodeURIComponent(gameId)}/players`,
            {
              headers: { "X-Player-Id": String(playerId) },
            }
          );
          if (res.ok) {
            const data = await res.json();
            setPlayersList(Array.isArray(data) ? data : []);
          }
        } catch (e) {
          // Silently fail
        }
      }, 500);

      // Detectar si es cómplice
      const isAccomplice =
        data.secret &&
        (data.secret.toLowerCase().includes("accomplice") ||
          data.secret === "You're the Accomplice!" ||
          data.secret === "You're the Accomplice!!");

      // Detectar si es el asesino
      const isMurderer = data.secret === "You're the Murderer!!";

      // Si es el asesino, manejar como revelación de asesino
      if (isMurderer) {
        console.log("🔴 DETECTADO ASESINO EN secret_revealed - Manejando como murderer_revealed");
        
        setMurdererRevealed(true);
        setMurdererName(data.revealer_name || data.player_name);

        // Mostrar notificación especial de asesino
        setRevealNotification({
          playerName: data.revealer_name || data.player_name,
          secret: "You're the Murderer!!",
          isMurderer: true,
        });

        // Esperar 5 segundos para que se vea la animación, luego llamar al endpoint de finalización
        setTimeout(async () => {
          try {
            console.log("🔴 LLAMANDO A FINISH-GAME (desde secret_revealed)");
            const baseUrl =
              import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
            await fetch(
              `${baseUrl}/game/${gameId}/finish-game`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-Player-Id": String(playerId),
                },
              }
            );
          } catch (error) {
            console.error("🔴 ERROR EN FINISH-GAME:", error);
          }
        }, 5000);
        
        return; // No mostrar la notificación genérica
      }

      // Mostrar notificación visual con animación para secretos normales
      setRevealNotification({
        playerName: data.revealer_name || data.player_name, // Backend envía revealer_name
        secret: data.secret,
        isAccomplice: isAccomplice,
      });
    };

    // Escuchar evento de asesino revelado
    const handleMurdererRevealed = async (data) => {
      console.log("🔴 EVENTO MURDERER_REVEALED RECIBIDO:", data);
      setMurdererRevealed(true);
      setMurdererName(data.player_name);

      // Si el secreto revelado pertenece al jugador actual, actualizar myRevealedSecretIndexes
      if (String(data.player_id) === String(playerId)) {
        setMyRevealedSecretIndexes((prev) => {
          if (data.secret_index !== null && data.secret_index !== undefined) {
            if (!prev.includes(data.secret_index)) {
              console.log(
                `✅ Agregando índice ${data.secret_index} a mis secretos revelados (asesino)`
              );
              return [...prev, data.secret_index];
            }
          }
          return prev;
        });
      }

      // Actualizar el jugador en la lista para mostrar el secreto revelado
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (String(p.id) === String(data.player_id)) {
            const updatedPlayer = { ...p };

            if (!Array.isArray(updatedPlayer.secrets)) {
              const count = updatedPlayer.secretsCount || 3;
              updatedPlayer.secrets = Array.from(
                { length: count },
                (_, idx) => ({
                  revealed: false,
                  value: null,
                })
              );
            }

            if (data.secret_index !== null && data.secret_index !== undefined) {
              updatedPlayer.secrets = updatedPlayer.secrets.map(
                (secret, idx) => {
                  if (idx === data.secret_index) {
                    return {
                      revealed: true,
                      is_revealed: true,
                      visible: true,
                      status: "revealed",
                      type: data.secret,
                      value: data.secret,
                      code: data.secret,
                      name: data.secret,
                    };
                  }
                  return secret;
                }
              );
            }

            return updatedPlayer;
          }
          return p;
        });
      });

      // Mostrar notificación especial
      console.log("🔴 MOSTRANDO NOTIFICACIÓN DE ASESINO");
      setRevealNotification({
        playerName: data.player_name,
        secret: "You're the Murderer!!",
        isMurderer: true,
      });

      // Esperar 5 segundos para que se vea la animación, luego llamar al endpoint de finalización
      setTimeout(async () => {
        try {
          console.log("🔴 LLAMANDO A FINISH-GAME");
          const baseUrl =
            import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
          const response = await fetch(
            `${baseUrl}/game/${gameId}/finish-game`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Player-Id": String(playerId),
              },
            }
          );

          // El evento game_finished llegará por WebSocket
        } catch (error) {
          console.error("🔴 ERROR EN FINISH-GAME:", error);
        }
      }, 5000);
    };

    // Escuchar evento de juego finalizado
    const handleGameFinished = (data) => {
      // Actualizar estados locales para el overlay
      setShowEndOverlay(true);
      setEndGameWinner(data.winner || null);
      setEndGameReason(data.reason);

      // Limpiar estados temporales
      setMurdererRevealed(false);
      setRevealNotification(null);
    };

    // Escuchar evento de fin de turno
    const handleTurnEnded = async (data) => {
      console.log("🔄 Evento turn_ended recibido:", data);
      
      // Actualizar información del turno actual
      await refreshTurnInfo();
      
      // Recargar los sets jugados para todos los jugadores
      await refreshPlayedSets();
      
      // Recargar el draft para sincronizar
      await loadDraftCards();
      
      // Recargar la mano del jugador para sincronizar
      await loadCards();
      
      // Recargar secretos (propios y rivales)
      await reloadAllSecrets();
      
      // Mostrar notificación visual si el jugador actual terminó su turno
      if (data.previous_player && String(data.previous_player) === localStorage.getItem("player_name")) {
        setShowTurnEnded(true);
        setTimeout(() => setShowTurnEnded(false), 2500);
      }
      
      // Mostrar notificación para todos de quién es el turno actual
      if (data.current_player) {
        console.log(`🎯 Turno actual: ${data.current_player}`);
      }
    };

    // Escuchar actualizaciones del draft por WebSocket
    const handleDraftUpdated = async (data) => {
      console.log("📦 Draft actualizado:", data);
      if (data.draft) {
        const normalized = normalizeCards(data.draft);
        setDraftCards(normalized);
      } else {
        // Si no viene el draft en el evento, recargarlo
        await loadDraftCards();
      }
    };

    // Escuchar actualizaciones de sets jugados por WebSocket
    const handleSetUpdated = async (data) => {
      console.log("🎴 Set actualizado/jugado:", data);
      await refreshPlayedSets();
      // También recargar la mano por si cambió
      await loadCards();
      // Recargar secretos por si cambiaron con el set
      await reloadAllSecrets();
    };

    // Escuchar cuando se roba un set
    const handleSetStolen = async (data) => {
      console.log("🎭 Set robado:", data);
      await refreshPlayedSets();
      // Recargar la mano por si cambió
      await loadCards();
      // Recargar secretos por si cambiaron con el robo
      await reloadAllSecrets();
    };

    // Escuchar cuando se descartan cartas
    const handleDiscardCards = async (data) => {
      console.log("🗑️ Cartas descartadas:", data);
      // Incrementar discardVersion para que TableCenter recargue las cartas descartadas
      setDiscardVersion((v) => v + 1);
      // Recargar la mano por si cambió
      await loadCards();
      // Recargar secretos por si se descartaron cartas especiales
      await reloadAllSecrets();
    };

    const handleLoadSecrets = async (data) => {
      console.log("🔐 Actualización de secretos (robo/cambio):", data);
      
      // Usar la función centralizada para recargar todos los secretos
      await reloadAllSecrets();
    };

    // Escuchar solicitud de revelación de detective
    const handleDetectiveRevealRequested = (data) => {
      console.log("🕵️ Solicitud de revelación recibida:", data);
      
      // Si el jugador actual es el objetivo, guardar la solicitud y mostrar mensaje
      if (data.target_id === playerId) {
        setRevealRequestFrom({
          requesterId: data.requester_id,
          requesterName: data.requester_name
        });
        setRequestedRevealMessage(`${data.requester_name} te ha solicitado que reveles un secreto`);
        console.log(`🕵️ ${data.requester_name} te ha solicitado que reveles un secreto`);
      }
      
      // Mostrar mensaje a todos los jugadores
      console.log(`📢 ${data.message}`);
    };

    // 🎭 Manejar solicitud de revelación de Ariadne Oliver
    const handleAriadneRevealRequest = (data) => {
      console.log("🎭🎭🎭 WebSocket ARIADNE REVEAL REQUEST recibido:", data);
      console.log("🎭 Mi player ID:", playerId);
      console.log("🎭 Player ID del evento:", data.player_id);
      console.log("🎭 ¿Soy yo?", data.player_id === playerId);
      
      // Si soy el dueño del set al que se agregó Ariadne
      if (data.player_id === playerId) {
        console.log("🎭✅ SOY EL DUEÑO DEL SET - Guardando ariadneRevealRequest");
        const requestData = {
          requesterId: data.requester_id,
          requesterName: data.requester_name,
          setIndex: data.set_index,
          message: data.message
        };
        console.log("🎭 Datos del request:", requestData);
        setAriadneRevealRequest(requestData);
        console.log(`🎭 ${data.requester_name} agregó Ariadne Oliver a tu set. Debes revelar un secreto.`);
      } else {
        console.log("🎭❌ NO SOY EL DUEÑO DEL SET");
      }
      
      // Refrescar sets para mostrar Ariadne agregada
      console.log("🎭 Refrescando sets jugados...");
      refreshPlayedSets();
    };

    // Escuchar evento de desgracia social
    const handleSocialDisgrace = async (data) => {
      console.log("🎭 Desgracia social detectada:", data);
      
      // Si es el jugador actual, activar el estado
      if (data?.player_name) {
        const currentPlayer = playersList.find((p) => p.id === playerId);
        if (currentPlayer?.name === data.player_name) {
          setInSocialDisgrace(true);
        }
      }
      
      // Actualizar el jugador en la lista (optimistic update)
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (p.name === data.player_name || String(p.id) === String(data.player_id)) {
            return { ...p, is_in_social_disgrace: true };
          }
          return p;
        });
      });
      
      // Recargar lista completa desde el servidor para sincronizar
      await loadPlayers();
      
      // Mostrar notificación visual
      setRevealNotification({
        playerName: data.player_name,
        secret: "Social Disgrace",
        isSocialDisgrace: true,
      });

      // Esperar 5 segundos para mostrar la animación antes de verificar victoria
      setTimeout(async () => {
        try {
          const baseUrl =
            import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
          
          // Llamar al endpoint finish-game para que el backend verifique las condiciones
          await fetch(
            `${baseUrl}/game/${gameId}/finish-game`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Player-Id": String(playerId),
              },
            }
          );
          // Si hay victoria, el evento game_finished llegará por WebSocket
        } catch (error) {
          console.error("Error verificando condición de victoria:", error);
        }
      }, 5000);
      
      // Recargar jugadores para actualizar UI
      if (data?.player_name) {
        loadPlayers();
      }
    };

    const handleRemovedSocialDisgrace = (data) => {
      console.log("😊 Jugador salió de desgracia social:", data);
      if (data?.player_name) {
        const currentPlayer = playersList.find((p) => p.id === playerId);
        if (currentPlayer?.name === data.player_name) {
          setInSocialDisgrace(false);
        }
        loadPlayers();
      }
    };

    const handleSecretMoved = async (data) => {
      console.log(
        "🔄 Secreto movido - data completa:",
        JSON.stringify(data, null, 2)
      );

      // Usar la función centralizada para recargar todos los secretos
      await reloadAllSecrets();
      
      console.log("✅ Actualización completa de secretos");
    };

    const handleEventPlayed = async (data) => {
      console.log("🎴 Evento jugado (WS recibido):", data);
      console.log("[DEBUG] playerId local:", playerId, "data.target_player_id:", data.target_player_id, "typeof:", typeof data.target_player_id);
      if (data && typeof data === 'object') {
        Object.keys(data).forEach(k => {
          console.log(`[DEBUG] data[${k}]:`, data[k]);
        });
      }

      // Si es "And then there was one more...", recargar secretos
      if (data.event_card_name === "And then there was one more...") {
        await handleSecretMoved(data);
      }

      // Si es "Cards off the table", refrescar manos y secretos de todos
      if (
        data.event_card_name === "Cards off the table" ||
        data.event_card_name === "Cards Off The Table" ||
        data.event_card_name?.toLowerCase?.() === "cards off the table"
      ) {
        console.log("🃏 Evento 'Cards off the table' detectado. Refrescando manos y secretos de todos los jugadores.");
        // Refrescar la mano del jugador local y de todos los jugadores
        if (typeof loadAllPlayersSecrets === 'function' && Array.isArray(opponents)) {
          await loadAllPlayersSecrets([...(opponents || []), { id: playerId }], true);
        }
        // Si el jugador actual es el objetivo, recargar su mano
        if (
          data.effect &&
          data.effect.target_player_id &&
          String(data.effect.target_player_id) === String(playerId)
        ) {
          setCardsOffTheTableMsg("Te han jugado 'Cards off the table'. Se eliminarán tus 'Not so fast'.");
          setShowCardsOffTheTableAlert(true);
          console.log('[DEBUG] Llamando a loadCards() tras recibir event_played (Cards off the table)');
          const cardsResult = await loadCards();
          console.log('[DEBUG] Resultado de loadCards() tras event_played:', cardsResult);
          // También loguear el estado de la mano
          setTimeout(async () => {
            console.log('[DEBUG] Llamando a loadCards() con delay para ver si cambia la mano');
            const delayedCards = await loadCards();
            console.log('[DEBUG] Resultado de loadCards() tras delay:', delayedCards);
          }, 500);
        }
        await refreshPlayedSets();
        await refreshTurnInfo();
      }

      // Aquí se pueden agregar handlers para otros eventos específicos si es necesario
    };

    const handleSecretHidden = async (data) => {
      console.log("🔒 Secreto ocultado por Parker Pyne:", data);
      
      // Mostrar notificación a todos los jugadores
      const message = `${data.player_name} jugó Parker Pyne y ocultó un secreto de ${data.target_player_name}`;
      setWaitingRevealMessage(message);
      
      // Limpiar el mensaje después de 4 segundos
      setTimeout(() => {
        setWaitingRevealMessage(null);
      }, 4000);
      
      // Actualizar la lista de jugadores para ocultar el secreto
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (String(p.id) === String(data.target_player_id)) {
            const updatedPlayer = { ...p };

            // Asegurar que existe el array de secrets
            if (Array.isArray(updatedPlayer.secrets)) {
              updatedPlayer.secrets = updatedPlayer.secrets.map((secret, idx) => {
                if (idx === data.secret_index) {
                  // Ocultar el secreto
                  return {
                    revealed: false,
                    is_revealed: false,
                    visible: false,
                    status: "hidden",
                    type: null,
                    value: null,
                  };
                }
                return secret;
              });
            }

            return updatedPlayer;
          }
          return p;
        });
      });

      // Si el secreto ocultado pertenece al jugador actual, actualizar myRevealedSecretIndexes
      if (String(data.target_player_id) === String(playerId)) {
        setMyRevealedSecretIndexes((prev) => {
          return prev.filter(idx => idx !== data.secret_index);
        });
      }

      console.log("✅ Secreto ocultado correctamente - actualización de estado completa");
    };

    // Handler para el evento WS personalizado de Cards off the table (solo objetivo)
    const handleCardsOffTheTableTargeted = (data) => {
      // Solo mostrar el modal y actualizar la mano si este jugador es el objetivo
      if (String(data.target_player_id) !== String(playerId)) return;
      setCardsOffTheTableMsg(data.message);
      setShowCardsOffTheTableAlert(true);
      if (typeof loadCards === 'function') {
        loadCards();
      }
    };

    WSService.on("secret_revealed", handleSecretRevealed);
    WSService.on("secret_hidden", handleSecretHidden);
    WSService.on("murderer_revealed", handleMurdererRevealed);
    WSService.on("detective_reveal_requested", handleDetectiveRevealRequested);
    WSService.on("ariadne_reveal_request", handleAriadneRevealRequest);
    WSService.on("social_disgrace", handleSocialDisgrace);
    WSService.on("removed_social_disgrace", handleRemovedSocialDisgrace);
    WSService.on("game_finished", handleGameFinished);
    WSService.on("turn_ended", handleTurnEnded);
    WSService.on("draft_updated", handleDraftUpdated);
    WSService.on("set_played", handleSetUpdated);
    WSService.on("set_added_to", handleSetUpdated);
    WSService.on("set_added_by_ariadne", handleSetUpdated);
    WSService.on("set_stolen", handleSetStolen);
    WSService.on("discard_cards", handleDiscardCards);
    WSService.on("player_update", handleLoadSecrets);
    WSService.on("event_played", handleEventPlayed);
    WSService.on("cards_off_the_table_targeted", handleCardsOffTheTableTargeted);
  console.log("[WS][Mesa.jsx] Suscrito a cards_off_the_table_targeted", handleCardsOffTheTableTargeted);

    // Cleanup
    return () => {
      WSService.off("secret_revealed", handleSecretRevealed);
      WSService.off("secret_hidden", handleSecretHidden);
      WSService.off("murderer_revealed", handleMurdererRevealed);
      WSService.off("detective_reveal_requested", handleDetectiveRevealRequested);
      WSService.off("ariadne_reveal_request", handleAriadneRevealRequest);
      WSService.off("social_disgrace", handleSocialDisgrace);
      WSService.off("removed_social_disgrace", handleRemovedSocialDisgrace);
      WSService.off("game_finished", handleGameFinished);
      WSService.off("turn_ended", handleTurnEnded);
      WSService.off("draft_updated", handleDraftUpdated);
      WSService.off("set_played", handleSetUpdated);
      WSService.off("set_added_to", handleSetUpdated);
      WSService.off("set_added_by_ariadne", handleSetUpdated);
      WSService.off("set_stolen", handleSetStolen);
      WSService.off("discard_cards", handleDiscardCards);
      WSService.off("player_update", handleLoadSecrets);
      WSService.off("event_played", handleEventPlayed);
      WSService.off("cards_off_the_table_targeted", handleCardsOffTheTableTargeted);
  console.log("[WS][Mesa.jsx] Desuscrito de cards_off_the_table_targeted", handleCardsOffTheTableTargeted);
    };
  }, [gameId, playerId, refreshPlayedSets, refreshTurnInfo, loadDraftCards, loadCards, loadSecrets, loadAllPlayersSecrets, loadPlayers, reloadAllSecrets, myRole, setDraftCards, normalizeCards]);

  const toggle = (uid) =>
    setSelected((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );

  const needToFull = Math.max(0, HAND_TARGET - myHand.length);
  
  // ============================================
  // 🎯 FLUJO POIROT/MISS MARPLE
  // ============================================
  
  // Estado para guardar el secreto a revelar después de jugar el set
  const [secretToRevealAfterSet, setSecretToRevealAfterSet] = useState(null);
  
  // Estado para Parker Pyne: secreto revelado a ocultar
  const [secretToHideAfterSet, setSecretToHideAfterSet] = useState(null); // { opponentId, secret, index }
  
  // Estado para trackear carta detective pendiente de agregar a un set
  const [pendingDetectiveCard, setPendingDetectiveCard] = useState(null); 
  // { setId, cardId, cardLabel }
  
  // Estado para trackear cuando se acaba de agregar una carta REQUEST_REVEAL a un set
  const [justAddedRequestRevealCard, setJustAddedRequestRevealCard] = useState(null);
  // { setId, cardName, targetPlayerId }

  // Detectar si las cartas seleccionadas son Poirot o Miss Marple
  const selectedCardsTypes = useMemo(() => {
    return selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer)
      .map((c) => c.t);
  }, [selected, myHand]);

  // Detectar detectives que requieren selección de oponente
  const isRequestRevealDetectiveSet = useMemo(() => {
    const cardTypes = selectedCardsTypes;
    
    if (cardTypes.length < 2) return { isSet: false, detective: null, hasBoth: false };
    
    // Detectives que solicitan que el rival revele su secreto
    const requestRevealDetectives = [
      "Tommy Beresford",
      "Tuppence Beresford",
      "Lady Eileen 'Bundle' Brent",
      "Mr Satterthwaite"
    ];
    
    // Filtrar comodines y verificar tipo
    const nonWildcards = cardTypes.filter(card => card !== "Harley Quin Wildcard");
    if (nonWildcards.length === 0) return { isSet: false, detective: null, hasBoth: false };
    
    // Caso especial: Tommy + Tuppence juntos
    const hasTommy = nonWildcards.includes("Tommy Beresford");
    const hasTuppence = nonWildcards.includes("Tuppence Beresford");
    const hasBothBeresford = hasTommy && hasTuppence;
    
    if (hasBothBeresford) {
      // Tommy + Tuppence es un set válido REQUEST_REVEAL
      return {
        isSet: true,
        detective: "Tommy Beresford & Tuppence Beresford",
        hasBoth: true
      };
    }
    
    const firstNonWildcard = nonWildcards[0];
    const allSameType = nonWildcards.every(card => card === firstNonWildcard);
    
    // Verificar si es un detective REQUEST_REVEAL_SECRET
    const isRequestReveal = requestRevealDetectives.includes(firstNonWildcard);
    
    // Validar que sean al menos 2 cartas del mismo detective
    const validCombination = cardTypes.length >= 2 && allSameType;
    
    return {
      isSet: allSameType && isRequestReveal && validCombination,
      detective: isRequestReveal ? firstNonWildcard : null,
      hasBoth: false
    };
  }, [selectedCardsTypes]);

  // Detectar Parker Pyne (ocultar secreto revelado)
  const isParkerPyneSet = useMemo(() => {
    const cardTypes = selectedCardsTypes;
    
    if (cardTypes.length < 2) return false;
    
    // Filtrar comodines
    const nonWildcards = cardTypes.filter(card => card !== "Harley Quin Wildcard");
    
    if (nonWildcards.length === 0) return false;
    
    const firstNonWildcard = nonWildcards[0];
    const allSameType = nonWildcards.every(card => card === firstNonWildcard);
    
    // Es Parker Pyne si todas las cartas no-comodín son Parker Pyne
    const isParkerPyne = firstNonWildcard === "Parker Pyne";
    
    // Validar combinaciones: 2 Parker Pyne o 1 Parker Pyne + 1 comodín
    const validCombination = cardTypes.length >= 2 && allSameType;
    
    return allSameType && isParkerPyne && validCombination;
  }, [selectedCardsTypes]);

  const isPoirotOrMissMarpleSet = useMemo(() => {
    const cardTypes = selectedCardsTypes;
    
    // Necesitamos al menos 2 cartas para hacer un set
    if (cardTypes.length < 2) return false;
    
    // Contar comodines (Harley Quin Wildcard)
    const wildcards = cardTypes.filter(card => card === "Harley Quin Wildcard");
    const wildcardCount = wildcards.length;
    
    // Obtener las cartas que no son comodines
    const nonWildcards = cardTypes.filter(card => card !== "Harley Quin Wildcard");
    
    // Si todas son comodines, no es un set válido de Poirot/Miss Marple
    if (nonWildcards.length === 0) return false;
    
    // Verificar que las cartas no-comodín sean todas iguales
    const firstNonWildcard = nonWildcards[0];
    const allSameType = nonWildcards.every(card => card === firstNonWildcard);
    
    // Debe ser Poirot o Miss Marple
    const isPoirotOrMarple = firstNonWildcard === "Hercule Poirot" || firstNonWildcard === "Miss Marple";
    
    // Validar combinaciones posibles:
    // - 3 iguales (3 Poirot o 3 Miss Marple)
    // - 2 iguales + 1 comodín
    // - 1 carta + 2 comodines
    const totalCards = cardTypes.length;
    const validCombination = (
      (totalCards === 3 && wildcardCount === 0 && allSameType) || // 3 iguales
      (totalCards === 3 && wildcardCount === 1 && allSameType) || // 2 + 1 comodín
      (totalCards === 3 && wildcardCount === 2 && allSameType)    // 1 + 2 comodines
    );
    
    return allSameType && isPoirotOrMarple && validCombination;
  }, [selectedCardsTypes]);

  // Limpiar el secreto guardado si cambian las cartas y ya no es un set de Poirot/Miss Marple
  // PERO NO limpiar si hay una carta detective pendiente de agregar a un set
  useEffect(() => {
    if (!isPoirotOrMissMarpleSet && secretToRevealAfterSet && !pendingDetectiveCard) {
      console.log("🧹 Limpiando secreto guardado (ya no es un set de Poirot/Miss Marple)");
      setSecretToRevealAfterSet(null);
    }
    
    // Limpiar secreto a ocultar si ya no es Parker Pyne Y no hay Parker Pyne pendiente
    if (!isParkerPyneSet && secretToHideAfterSet && pendingDetectiveCard?.type !== 'HIDE_SECRET') {
      console.log("🧹 Limpiando secreto a ocultar (ya no es Parker Pyne)");
      setSecretToHideAfterSet(null);
    }
    
    // Limpiar jugador objetivo si ya no es un set REQUEST_REVEAL
    if (!isRequestRevealDetectiveSet.isSet && targetPlayerForReveal) {
      console.log("🧹 Limpiando jugador objetivo (ya no es un set REQUEST_REVEAL)");
      setTargetPlayerForReveal(null);
      setSelectedOpponentId(null);
    }
  }, [isPoirotOrMissMarpleSet, secretToRevealAfterSet, pendingDetectiveCard, isRequestRevealDetectiveSet.isSet, targetPlayerForReveal, isParkerPyneSet, secretToHideAfterSet]);
  
  // En desgracia social: solo puede robar 1 vez, descartar 1 vez y finalizar turno
  const disableDraw =
    finished || (inSocialDisgrace && socialDisgraceDrawCount >= 1);
  const disableDiscard =
    finished || (inSocialDisgrace && socialDisgraceDiscardCount >= 1);
  const disableEndTurn = !isMyTurn || finished; // Puede finalizar turno incluso en desgracia social
  const disablePlaySet = inSocialDisgrace;
  const disablePlayEvent = inSocialDisgrace;
  
  // Debug para evento
  console.log("🎴 Estado botón evento:", {
    disableJugarEvent: state.disableJugarEvent,
    inSocialDisgrace,
    finalDisable: state.disableJugarEvent || inSocialDisgrace,
    selectedLength: selected.length,
    selectedCard: selected.length === 1 ? myHand.find(c => c.id === selected[0]) : null
  });

  const esJugableSet = (cards) => {
    if (!cards || cards.length === 0) return false;
    // Un set solo puede tener cartas de detective o lugar
    return cards.every(
      (card) => card.type === "DETECTIVE" || card.type === "PLACE"
    );
  };

  const handleJugarSet = async () => {
    const selectedCards = selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer);
    
    console.log("🃏 Cartas seleccionadas (estructura completa):", selectedCards);
    
    const serverIds = selectedCards.map((c) => String(c.serverId));
    console.log("📋 Server IDs extraídos:", serverIds);
    
    // Verificar si es un set de detectives que requiere selección de oponente
    // PERO NO JUGAR EL SET TODAVÍA - solo mostrar selector
    if (isRequestRevealDetectiveSet.isSet && !targetPlayerForReveal) {
      console.log("🕵️ Set de detective REQUEST_REVEAL detectado:", isRequestRevealDetectiveSet.detective);
      console.log("❌ NO se puede jugar sin seleccionar un jugador objetivo");
      return; // No hacer nada, esperar que seleccionen jugador
    }
    
    // Si ya hay un jugador seleccionado, enviar la notificación Y jugar el set
    if (isRequestRevealDetectiveSet.isSet && targetPlayerForReveal) {
      console.log("📢 Enviando solicitud de revelación a jugador:", targetPlayerForReveal);
      console.log("🃏 Server IDs a enviar:", serverIds);
      
      try {
        // 1. Primero enviar la solicitud al jugador objetivo
        const respTarget = await secretService.selectTarget({
          game_id: gameId,
          player_id: playerId,
          target_id: targetPlayerForReveal,
          detective_card_ids: serverIds,
        });
        console.log("✅ Solicitud enviada al jugador:", respTarget);
        
        // 2. Ahora jugar el set normalmente (sin effect_target ni effect_secret)
        // El efecto se ejecutará cuando el target revele su secreto
        const respPlay = await gameService.playSet({
          game_id: gameId,
          player_id: playerId,
          card_ids: serverIds,  // Usar card_ids en lugar de card_names
          // NO enviar effect_target_player_id ni effect_secret_index aquí
        });
        console.log("✅ Set jugado:", respPlay);
        
        // Detectar si es Satterthwaite con Wildcard
        console.log("🔍 Cartas seleccionadas para detectar bonus:", selectedCards);
        
        const hasSatterthwaite = selectedCards.some(card => {
          const isSatter = card.t === "Mr Satterthwaite" || 
                          card.type === "Mr Satterthwaite" ||
                          card.name === "Mr Satterthwaite" ||
                          (card.t && card.t.includes("Satterthwaite"));
          if (isSatter) console.log("✅ Satterthwaite encontrado:", card);
          return isSatter;
        });
        
        const hasWildcard = selectedCards.some(card => {
          const isWild = card.type === "WILDCARD" || 
                         (card.t && card.t.toLowerCase().includes("wildcard")) ||
                         (card.name && card.name.toLowerCase().includes("wildcard")) ||
                         card.t === "Harley Quin Wildcard";
          if (isWild) console.log("✅ Wildcard encontrado:", card);
          return isWild;
        });
        
        console.log(`🎭 ¿Tiene Satterthwaite? ${hasSatterthwaite}`);
        console.log(`🃏 ¿Tiene Wildcard? ${hasWildcard}`);
        
        // Guardar el bonus para mostrarlo después de que se revele el secreto
        if (hasSatterthwaite && hasWildcard) {
          console.log("🎉 BONUS ACTIVADO: Se mostrará mensaje después de la revelación");
          setSatterthwaiteBonus(true);
        }
        
        // Recargar las cartas de la mano para que desaparezcan las jugadas
        await loadCards();
        
        // Mostrar mensaje flotante en lugar de alert
        const targetName = opponents.find(p => p.id === targetPlayerForReveal)?.name || "jugador";
        setWaitingRevealMessage(`Esperando a que ${targetName} revele su secreto...`);
        
        // Limpiar estados
        setTargetPlayerForReveal(null);
        setSelectedOpponentId(null);
        setSelected([]);
        
      } catch (err) {
        console.error("❌ Error al enviar solicitud:", err);
        alert(err?.message || "Error al enviar la solicitud.");
      }
      return;
    }
    
    // Si es un set de Poirot/Miss Marple y hay un secreto seleccionado,
    // enviar los datos del efecto al backend
    if (isPoirotOrMissMarpleSet && secretToRevealAfterSet) {
      console.log("🎯 Jugando set con efecto de revelación:", secretToRevealAfterSet);
      
      const { opponentId, index } = secretToRevealAfterSet;
      
      // Asegurarse de que sean números
      const targetPlayerId = Number(opponentId);
      const targetSecretIndex = Number(index);
      
      console.log("📤 Enviando al backend:", {
        effect_target_player_id: targetPlayerId,
        effect_secret_index: targetSecretIndex,
        tipos: {
          targetPlayerId: typeof targetPlayerId,
          targetSecretIndex: typeof targetSecretIndex
        }
      });
      
      try {
        // Llamar al servicio con los parámetros del efecto
        const response = await gameService.playSet({
          game_id: gameId,
          player_id: playerId,
          card_ids: serverIds,
          effect_target_player_id: targetPlayerId,
          effect_secret_index: targetSecretIndex,
        });
        
        console.log("✅ Set jugado y secreto revelado por el backend:", response);
        
        // Recargar la mano del jugador (esto limpia las cartas jugadas)
        await loadCards();
        
        // Limpiar estados de secreto
        setSecretToRevealAfterSet(null);
        setSelectedOpponentSecret(null);
        
        // Refrescar sets jugados
        await refreshPlayedSets();
        
      } catch (err) {
        console.error("❌ Error al jugar set con efecto:", err);
        alert(err?.message || "Error al jugar set con efecto.");
      }
    } 
    // Si es un set de Parker Pyne y hay un secreto revelado seleccionado, ocultarlo
    else if (isParkerPyneSet && secretToHideAfterSet) {
      console.log("🎯 Parker Pyne jugado - Ocultando secreto:", secretToHideAfterSet);
      
      const { opponentId, index } = secretToHideAfterSet;
      
      // Asegurarse de que sean números
      const targetPlayerId = Number(opponentId);
      const targetSecretIndex = Number(index);
      
      console.log("📤 Enviando al backend:", {
        effect_target_player_id: targetPlayerId,
        effect_secret_index: targetSecretIndex,
        tipos: {
          targetPlayerId: typeof targetPlayerId,
          targetSecretIndex: typeof targetSecretIndex
        }
      });
      
      try {
        // Llamar al servicio con los parámetros del efecto
        const response = await gameService.playSet({
          game_id: gameId,
          player_id: playerId,
          card_ids: serverIds,
          effect_target_player_id: targetPlayerId,
          effect_secret_index: targetSecretIndex,
        });
        
        console.log("✅ Set de Parker Pyne jugado y secreto ocultado:", response);
        
        // Recargar la mano del jugador (esto limpia las cartas jugadas)
        await loadCards();
        
        // Limpiar estados de secreto
        setSecretToHideAfterSet(null);
        setSelectedOpponentSecret(null);
        setSelectedMySecretIndex(null);
        
        // Refrescar sets jugados
        await refreshPlayedSets();
        
      } catch (err) {
        console.error("❌ Error al jugar Parker Pyne:", err);
        alert(err?.message || "Error al ocultar secreto.");
      }
    } 
    else {
      // Jugar set normal sin efecto
      await onJugarSet(serverIds);
    }
  };

  const handleConfirmAddCard = async (targetSet, card) => {
    try {
      const setId = targetSet.setId || targetSet.id;
      
      // 🎭 ARIADNE OLIVER: Se añade al set de otro jugador y ese jugador debe revelar secreto
      const isAriadneOliver = card.t === "Ariadne Oliver";
      
      // Verificar si la carta es Poirot o Miss Marple (REVEAL_SECRET)
      const isRevealSecretDetective = card.t === "Hercule Poirot" || card.t === "Miss Marple";
      const isParkerPyneDetective = card.t === "Parker Pyne";
      
      // Verificar si la carta es REQUEST_REVEAL detective
      const isRequestRevealDetective = [
        "Tommy Beresford",
        "Tuppence Beresford",
        "Lady Eileen 'Bundle' Brent",
        "Mr Satterthwaite"
      ].includes(card.t);
      
      if (isAriadneOliver) {
        // Validar que el set pertenece a otro jugador
        const targetSetOwnerId = targetSet.player_id || targetSet.playerId;
        
        if (!targetSetOwnerId || Number(targetSetOwnerId) === Number(playerId)) {
          console.warn("⚠️ Ariadne Oliver solo puede agregarse a sets de otros jugadores");
          alert("Ariadne Oliver solo puede agregarse a sets de otros jugadores");
          return;
        }
        
        console.log("🎭 Detectado Ariadne Oliver - Set del jugador:", targetSetOwnerId);
        
        // Agregar Ariadne sin especificar secreto (el backend pedirá al dueño que revele)
        const actualServerId = card.serverId || card.id || card.t;
        await addSpecificCardToSet({
          setId: setId,
          cardServerId: actualServerId
          // NO enviamos effect_target_player_id ni effect_secret_index
          // El backend enviará un evento WebSocket al dueño del set
        });
        
        setSetToAddCard(null);
        await loadCards();
        await refreshPlayedSets();
        
      } else if (isRevealSecretDetective) {
        // Si es Poirot/Miss Marple, guardar pendiente y pedir selección de secreto
        const actualServerId = card.serverId || card.id || card.t;
        setPendingDetectiveCard({
          setId: setId,
          cardId: card.t,
          cardServerId: actualServerId,
          type: 'REVEAL_SECRET'
        });
        setSetToAddCard(null); // Cerrar modal de selección de carta
      } else if (isParkerPyneDetective) {
        // Si es Parker Pyne, guardar pendiente y pedir selección de secreto revelado para ocultar
        const actualServerId = card.serverId || card.id || card.t;
        setPendingDetectiveCard({
          setId: setId,
          cardId: card.t,
          cardServerId: actualServerId,
          type: 'HIDE_SECRET'
        });
        setSetToAddCard(null); // Cerrar modal de selección de carta
      } else if (isRequestRevealDetective) {
        // Si es REQUEST_REVEAL detective, guardar pendiente y pedir selección de jugador
        const actualServerId = card.serverId || card.id || card.t;
        setPendingDetectiveCard({
          setId: setId,
          cardId: card.t,
          cardServerId: actualServerId,
          type: 'REQUEST_REVEAL'
        });
        setSetToAddCard(null); // Cerrar modal de selección de carta
      } else {
        // Carta normal, agregar directamente sin efecto usando la nueva función
        await addSpecificCardToSet({
          setId: setId,
          cardServerId: card.serverId
        });
        setSetToAddCard(null);
      }
    } catch (err) {
      console.error("Error al agregar carta:", err);
    }
  };
  
  // Función para confirmar agregar carta detective después de seleccionar secreto (Poirot/Miss Marple)
  const handleConfirmAddDetectiveCard = async () => {
    try {
      if (!pendingDetectiveCard || !secretToRevealAfterSet) {
        console.warn("⚠️ Falta información para completar la acción");
        return;
      }
      
      await addSpecificCardToSet({
        setId: pendingDetectiveCard.setId,
        cardServerId: pendingDetectiveCard.cardServerId,
        effect_target_player_id: Number(secretToRevealAfterSet.opponentId),
        effect_secret_index: Number(secretToRevealAfterSet.index)
      });
      
      // Limpiar todos los estados
      setPendingDetectiveCard(null);
      setSecretToRevealAfterSet(null);
      setSelectedOpponentSecret(null);
      await loadCards();
      
    } catch (err) {
      console.error("Error al agregar carta detective:", err);
      // Mostrar error en consola en lugar de alert
    }
  };

  // Función para confirmar agregar Parker Pyne después de seleccionar secreto revelado para ocultar
  const handleConfirmAddParkerPyneCard = async () => {
    try {
      if (!pendingDetectiveCard || !secretToHideAfterSet) {
        console.warn("⚠️ Falta información para completar la acción de Parker Pyne");
        return;
      }
      
      await addSpecificCardToSet({
        setId: pendingDetectiveCard.setId,
        cardServerId: pendingDetectiveCard.cardServerId,
        effect_target_player_id: Number(secretToHideAfterSet.opponentId),
        effect_secret_index: Number(secretToHideAfterSet.index)
      });
      
      // Limpiar todos los estados
      setPendingDetectiveCard(null);
      setSecretToHideAfterSet(null);
      setSelectedOpponentSecret(null);
      setSelectedMySecretIndex(null);
      await loadCards();
      
    } catch (err) {
      console.error("Error al agregar Parker Pyne:", err);
    }
  };

  // Función para confirmar agregar carta REQUEST_REVEAL detective después de seleccionar jugador
  const handleConfirmAddRequestRevealCard = async () => {
    try {
      console.log("🚀 handleConfirmAddRequestRevealCard - Estado:", {
        pendingDetectiveCard,
        selectedOpponentId,
        targetPlayerForReveal
      });
      
      if (!pendingDetectiveCard || !selectedOpponentId) {
        console.warn("⚠️ Falta información para completar la acción de REQUEST_REVEAL", {
          hasPendingCard: !!pendingDetectiveCard,
          hasSelectedOpponent: !!selectedOpponentId
        });
        return;
      }
      
      // Solo agregar la carta al set (NO ejecutar el efecto todavía)
      console.log("➕ Agregando carta REQUEST_REVEAL al set:", pendingDetectiveCard.cardId);
      await addSpecificCardToSet({
        setId: pendingDetectiveCard.setId,
        cardServerId: pendingDetectiveCard.cardServerId
      });
      
      console.log("✅ Carta agregada exitosamente, ahora debes solicitar la revelación");
      
      // Guardar información de la carta agregada para mostrar botón de solicitar revelación
      setJustAddedRequestRevealCard({
        setId: pendingDetectiveCard.setId,
        cardName: pendingDetectiveCard.cardId,
        targetPlayerId: selectedOpponentId
      });
      
      // Guardar el target seleccionado para usarlo después con el botón de solicitar revelación
      setTargetPlayerForReveal(selectedOpponentId);
      
      // Limpiar estados temporales
      setPendingDetectiveCard(null);
      setSelectedOpponentId(null);
      
      // Recargar cartas y sets jugados
      await loadCards();
      await refreshPlayedSets();
      
    } catch (err) {
      console.error("Error al agregar carta REQUEST_REVEAL detective:", err);
    }
  };

  // 🎭 Función para revelar secreto propio cuando Ariadne Oliver fue agregada a tu set
  const handleConfirmAddAriadneCard = async () => {
    console.log("🎭🎭🎭 CLICK EN BOTÓN ARIADNE - Inicio de función");
    try {
      console.log("🎭 handleConfirmAddAriadneCard - Estado:", {
        ariadneRevealRequest,
        selectedMySecretIndex,
        mySecrets
      });
      
      if (!ariadneRevealRequest || selectedMySecretIndex === null) {
        console.warn("⚠️ Falta información para revelar secreto por Ariadne Oliver", {
          hasRequest: !!ariadneRevealRequest,
          hasSelectedSecret: selectedMySecretIndex !== null
        });
        alert("⚠️ Debes seleccionar un secreto primero");
        return;
      }
      
      console.log("🎭 Revelando secreto propio debido a Ariadne Oliver");
      
      // Revelar mi secreto usando el endpoint normal de reveal
      const secretToReveal = mySecrets[selectedMySecretIndex];
      console.log("🎭 Secreto a revelar:", secretToReveal, "índice:", selectedMySecretIndex);
      
      await secretService.reveal({
        player_id: playerId,
        game_id: gameId,
        secret_index: selectedMySecretIndex
      });
      
      console.log("✅ Secreto revelado exitosamente por Ariadne Oliver:", secretToReveal);
      
      // Limpiar estados
      setAriadneRevealRequest(null);
      setSelectedMySecretIndex(null);
      
      // Recargar datos
      await loadSecrets();
      await refreshPlayedSets();
      
    } catch (err) {
      console.error("❌ Error al revelar secreto por Ariadne Oliver:", err);
      alert("Error al revelar secreto: " + err.message);
    }
  };

  const [setToAddCard, setSetToAddCard] = useState(null);
  
  // Detectar si el modal de "agregar carta" está abierto con cartas detectivescas disponibles
  const hasDetectiveCardToAdd = useMemo(() => {
    if (!setToAddCard) return false;
    const revealSecretDetectives = ["Hercule Poirot", "Miss Marple"];
    const requestRevealDetectives = ["Tommy Beresford", "Tuppence Beresford", "Lady Eileen 'Bundle' Brent", "Mr Satterthwaite"];
    const allDetectives = [...revealSecretDetectives, ...requestRevealDetectives];
    return myHand.some(card => allDetectives.includes(card.t));
  }, [setToAddCard, myHand]);

  const handleAddCardClick = (targetSet) => {
    setSetToAddCard(targetSet);
  };

  const goToGameList = () => navigate("/listarpartida");

  // Oponentes calculados a partir de playersList (excluye al jugador actual)
  const opponents = useMemo(() => {
    try {
      const result = (playersList || [])
        .filter((p) => String(p.id) !== String(playerId))
        .map((p) => {
          return {
            ...p, // ← AGREGAR TODAS LAS PROPIEDADES DEL JUGADOR
            // Solo usar allPlayersSecrets si p.secrets no existe o está vacío
            secrets:
              Array.isArray(p.secrets) && p.secrets.length > 0
                ? p.secrets
                : allPlayersSecrets?.[p.id]?.secrets?.map((s, idx) => ({
                    type: s,
                    value: s,
                    revealed:
                      allPlayersSecrets[p.id]?.revealedIndexes?.includes(idx) ||
                      false,
                  })) || [],
          };
        });
      return result;
    } catch (e) {
      console.error('❌ Error en opponents useMemo:', e);
      return [];
    }
  }, [playersList, playerId, allPlayersSecrets]);

  const handleSelectOpponentSecret = (opponentId, index) => {
    // Si hay una carta REQUEST_REVEAL pendiente, seleccionar al JUGADOR en lugar del secreto
    if (pendingDetectiveCard && pendingDetectiveCard.type === 'REQUEST_REVEAL') {
      handleSelectOpponent(opponentId);
      return;
    }
    
    setSelectedOpponentSecret((prev) => {
      // toggle si vuelven a hacer click en el mismo
      if (
        prev &&
        String(prev.opponentId) === String(opponentId) &&
        prev.index === index
      ) {
        // Si se deselecciona, limpiar también los secretos guardados
        setSecretToRevealAfterSet(null);
        setSecretToHideAfterSet(null);
        return null;
      }
      
      // Si hay una carta detective REVEAL_SECRET pendiente, guardar el secreto para enviar con la carta
      if (pendingDetectiveCard && pendingDetectiveCard.type === 'REVEAL_SECRET') {
        setSecretToRevealAfterSet({ opponentId, index });
        return { opponentId, index };
      }
      
      // Si hay una carta detective HIDE_SECRET (Parker Pyne) pendiente, guardar el secreto revelado para ocultar
      if (pendingDetectiveCard && pendingDetectiveCard.type === 'HIDE_SECRET') {
        // Verificar que el secreto esté revelado
        const opponent = opponents.find(p => String(p.id) === String(opponentId));
        const secret = opponent?.secrets?.[index];
        
        if (secret && secret.revealed) {
          setSecretToHideAfterSet({ 
            opponentId, 
            secret: secret.type || secret.value,
            index 
          });
          return { opponentId, index };
        } else {
          console.warn("⚠️ Parker Pyne solo puede ocultar secretos REVELADOS");
          return prev;
        }
      }
      
      // Si es un set de Parker Pyne, guardar el secreto REVELADO para ocultarlo después del set
      if (isParkerPyneSet && selected.length > 0) {
        // Verificar que el secreto esté revelado
        const opponent = opponents.find(p => String(p.id) === String(opponentId));
        const secret = opponent?.secrets?.[index];
        
        if (secret && secret.revealed) {
          setSecretToHideAfterSet({ 
            opponentId, 
            secret: secret.type || secret.value,
            index 
          });
        } else {
          // Si no está revelado, mostrar mensaje
          console.warn("⚠️ Parker Pyne solo puede ocultar secretos REVELADOS");
          return prev;
        }
        return { opponentId, index };
      }
      
      // Si es un set de Poirot o Miss Marple, guardar el secreto para revelarlo después del set
      if (isPoirotOrMissMarpleSet && selected.length > 0) {
        setSecretToRevealAfterSet({ opponentId, index });
      }
      
      return { opponentId, index };
    });
  };

  // Selección de secreto propio (para revelar cuando el rival te lo pida)
  const [selectedMySecretIndex, setSelectedMySecretIndex] = useState(null);
  
  // 🎭 Debug para Ariadne Oliver - DEBE estar después de la declaración de selectedMySecretIndex
  useEffect(() => {
    console.log("🎭 CAMBIO EN ariadneRevealRequest:", ariadneRevealRequest);
    console.log("🎭 CAMBIO EN selectedMySecretIndex:", selectedMySecretIndex);
    console.log("🎭 ¿Botón visible?", ariadneRevealRequest && selectedMySecretIndex !== null);
  }, [ariadneRevealRequest, selectedMySecretIndex]);
  
  // Tracking de índices de secretos revelados (para mostrar indicador visual)
  // IMPORTANTE: Inicializar vacío - se cargará desde el backend
  const [myRevealedSecretIndexes, setMyRevealedSecretIndexes] = useState([]);
  const [revealedIndexesLoaded, setRevealedIndexesLoaded] = useState(false);

  // Cargar índices de secretos revelados desde el backend cuando se cargan los secretos
  // Este es el efecto PRINCIPAL que sincroniza con el servidor
  useEffect(() => {

    // Corregido: fetch con headers correctamente anidados
    const loadRevealedIndexes = async () => {
      try {
        const res = await fetch(
          `/game/${gameId}/secretos?player_id=${playerId}`,
          {
            method: "GET",
            headers: { "X-Player-Id": String(playerId) }
          }
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.revealed_secret_indexes)) {
            console.log(
              "✅ Cargando índices revelados desde backend:",
              data.revealed_secret_indexes
            );
            setMyRevealedSecretIndexes(data.revealed_secret_indexes);
            setRevealedIndexesLoaded(true);
          }
        }
      } catch (e) {
        console.warn("Error al cargar índices revelados desde backend:", e);
        // Fallback: cargar desde localStorage solo si falla el backend
        try {
          const storageKey = `revealed_secrets_${gameId}_${playerId}`;
          const stored = localStorage.getItem(storageKey);
          if (stored) {
            const parsed = JSON.parse(stored);
            console.log("⚠️ Fallback: cargando desde localStorage:", parsed);
            setMyRevealedSecretIndexes(Array.isArray(parsed) ? parsed : []);
          }
        } catch (e2) {
          console.warn("Error al cargar desde localStorage:", e2);
        }
        setRevealedIndexesLoaded(true);
      }
    };

    loadRevealedIndexes();
    // Solo cargar una vez cuando cambian los secretos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mySecrets]);

  // Backup en localStorage SOLO después de que se haya cargado desde el backend
  useEffect(() => {
    if (!revealedIndexesLoaded) return; // No guardar hasta que hayamos cargado del backend

    try {
      const storageKey = `revealed_secrets_${gameId}_${playerId}`;
      localStorage.setItem(storageKey, JSON.stringify(myRevealedSecretIndexes));
      console.log("💾 Guardando en localStorage:", myRevealedSecretIndexes);
    } catch (e) {
      console.warn("Error al guardar secretos revelados en localStorage:", e);
    }
  }, [myRevealedSecretIndexes, gameId, playerId, revealedIndexesLoaded]);

  const handleSelectMySecret = (index) => {
    console.log("🎯 handleSelectMySecret - índice seleccionado:", index);
    console.log("🎯 Estado actual ariadneRevealRequest:", ariadneRevealRequest);
    console.log("🎯 ¿Es Parker Pyne?:", isParkerPyneSet);
    console.log("🎯 ¿Pending detective card (HIDE_SECRET)?:", pendingDetectiveCard?.type === 'HIDE_SECRET');
    
    // Si hay una carta Parker Pyne pendiente de agregar a un set y el secreto está revelado
    if (pendingDetectiveCard?.type === 'HIDE_SECRET' && myRevealedSecretIndexes.includes(index)) {
      console.log("🎯 Parker Pyne pendiente: Seleccionando mi propio secreto revelado para ocultar");
      
      if (selectedMySecretIndex === index) {
        console.log("🔄 Deseleccionando secreto propio");
        setSecretToHideAfterSet(null);
        setSelectedMySecretIndex(null);
        return;
      }
      
      const secret = mySecrets[index];
      setSecretToHideAfterSet({ 
        opponentId: playerId, // Mi propio ID
        secret: secret,
        index: index,
        isOwnSecret: true // Flag para indicar que es secreto propio
      });
      setSelectedMySecretIndex(index);
      return;
    }
    
    // Si es Parker Pyne y el secreto está revelado, permitir selección para ocultar
    if (isParkerPyneSet && myRevealedSecretIndexes.includes(index)) {
      console.log("🎯 Parker Pyne: Seleccionando mi propio secreto revelado para ocultar");
      
      // Toggle: si ya está seleccionado, deseleccionar
      if (selectedMySecretIndex === index) {
        console.log("🔄 Deseleccionando secreto propio");
        setSecretToHideAfterSet(null);
        setSelectedMySecretIndex(null);
        return;
      }
      
      const secret = mySecrets[index];
      setSecretToHideAfterSet({ 
        opponentId: playerId, // Mi propio ID
        secret: secret,
        index: index,
        isOwnSecret: true // Flag para indicar que es secreto propio
      });
      setSelectedMySecretIndex(index);
      return;
    }
    
    setSelectedMySecretIndex((prev) => {
      const newValue = prev === index ? null : index;
      console.log("🎯 Nuevo selectedMySecretIndex:", newValue);
      return newValue;
    });
  };

  // Modal para revelar mi propio secreto
  const [showConfirmRevealMySecret, setShowConfirmRevealMySecret] =
    useState(false);
  const [showConfirmRevealRequested, setShowConfirmRevealRequested] =
    useState(false);

  const handleRevealMySecret = () => {
    if (selectedMySecretIndex === null) return;
    
    // Si hay un REQUEST_REVEAL pendiente, manejar de forma diferente
    if (revealRequestFrom) {
      setShowConfirmRevealRequested(true);
    } else {
      setShowConfirmRevealMySecret(true);
    }
  };

  const handleConfirmRevealMySecret = async () => {
    if (selectedMySecretIndex === null) return;

    const secretToReveal = mySecrets[selectedMySecretIndex];
    console.log(
      "Revelando mi secreto:",
      secretToReveal,
      "índice:",
      selectedMySecretIndex
    );

    try {
      const resp = await secretService.reveal({
        game_id: gameId,
        player_id: playerId,
        secret: secretToReveal,
      });
      console.log("Respuesta revelar mi secreto:", resp);

      // Agregar el índice a la lista de secretos revelados
      setMyRevealedSecretIndexes((prev) => {
        if (prev.includes(selectedMySecretIndex)) return prev;
        return [...prev, selectedMySecretIndex];
      });
    } catch (err) {
      console.error("Error al revelar secreto:", err);
    }

    setShowConfirmRevealMySecret(false);
    setSelectedMySecretIndex(null);
  };

  const handleConfirmRevealRequested = async () => {
    if (selectedMySecretIndex === null || !revealRequestFrom) return;

    const secretToReveal = mySecrets[selectedMySecretIndex];
    console.log(
      "Revelando secreto solicitado por:",
      revealRequestFrom.requesterName,
      "secreto:",
      secretToReveal,
      "índice:",
      selectedMySecretIndex
    );

    try {
      // Usar el endpoint normal de reveal con secret_index
      const resp = await secretService.reveal({
        game_id: gameId,
        player_id: playerId,
        secret_index: selectedMySecretIndex,  // Enviar índice en lugar de nombre
      });
      console.log("Respuesta revelar secreto solicitado:", resp);

      // Agregar el índice a la lista de secretos revelados
      setMyRevealedSecretIndexes((prev) => {
        if (prev.includes(selectedMySecretIndex)) return prev;
        return [...prev, selectedMySecretIndex];
      });

      // Limpiar el estado de reveal request
      onRevealRequestComplete();
    } catch (err) {
      console.error("Error al revelar secreto solicitado:", err);
    }

    setShowConfirmRevealRequested(false);
    setSelectedMySecretIndex(null);
    setRequestedRevealMessage(null); // Limpiar mensaje flotante después de cerrar modal
    loadSecrets();
  };

  // Revelar secreto específico de un rival (carta seleccionada)
  const [showConfirmRevealOpponentSecret, setShowConfirmRevealOpponentSecret] =
    useState(false);

  const handleRevealOpponentSecret = () => {
    if (!selectedOpponentSecret) return;
    setShowConfirmRevealOpponentSecret(true);
  };

  const handleConfirmRevealOpponentSecret = async () => {
    if (!selectedOpponentSecret) return;

    const { opponentId, index } = selectedOpponentSecret;
    const opponent = opponents.find((p) => String(p.id) === String(opponentId));

    console.log(
      "🔍 Revelando secreto del rival:",
      opponent?.name,
      "índice:",
      index
    );

    try {
      // Revela el secreto del jugador objetivo por índice
      const resp = await secretService.reveal({
        game_id: gameId,
        player_id: opponentId,
        secret_index: index,
      });
      console.log("✅ Respuesta revelar rival:", resp);

      // SI NO es el asesino, hacer actualización optimista
      // Si ES el asesino, el evento WebSocket "murderer_revealed" lo manejará
      const revealedSecret = resp?.revealed_secret;
      const isMurderer = revealedSecret === "You're the Murderer!!";
      
      if (!isMurderer) {
        // Actualización optimista solo para secretos normales
        setPlayersList((prev) => {
          try {
            return prev.map((p) => {
              if (String(p.id) !== String(opponentId)) return p;
              const secretsArr = Array.isArray(p.secrets) ? [...p.secrets] : null;
              if (!secretsArr) return p; // si no existe, esperamos al próximo polling
              secretsArr[index] = {
                ...(typeof secretsArr[index] === "object" &&
                secretsArr[index] !== null
                  ? secretsArr[index]
                  : {}),
                type: revealedSecret ?? "revealed",
                revealed: true,
                visible: true,
                status: "revealed",
              };
              return { ...p, secrets: secretsArr };
            });
          } catch {
            return prev;
          }
        });
      } else {
        console.log("🔴 ES EL ASESINO - Esperando evento WebSocket murderer_revealed");
      }
    } catch (err) {
      console.error("❌ Error al revelar secreto del rival:", err);
    }

    setShowConfirmRevealOpponentSecret(false);
    setSelectedOpponentSecret(null);
  };

  // Selección de jugador oponente (para pedirle que revele un secreto)
  // IMPORTANTE: Usar el estado del hook, no crear uno local
  const selectedOpponentId = state.selectedOpponentId;
  const setSelectedOpponentId = actions.setSelectedOpponentId;
  
  const [showConfirmRevealRequest, setShowConfirmRevealRequest] =
    useState(false);
  // Nuevos estados para las acciones de jugador
  const [showConfirmStealSecret, setShowConfirmStealSecret] = useState(false);
  const [showConfirmPassHandCard, setShowConfirmPassHandCard] = useState(false);
  const [showConfirmStealRevealedSecret, setShowConfirmStealRevealedSecret] =
    useState(false);

  const selectedOpponentSecretData = useMemo(() => {
    if (!selectedOpponentSecret) return null;
    const { opponentId, index } = selectedOpponentSecret;
    const opponent = playersList.find(
      (p) => String(p.id) === String(opponentId)
    );

    // Si no encontramos al oponente o sus secretos
    if (
      !opponent ||
      !Array.isArray(opponent.secrets) ||
      !opponent.secrets[index]
    ) {
      return {
        isRevealed: false,
        opponentId,
        index,
        opponentName: opponent?.name,
      };
    }

    const secret = opponent.secrets[index];

    // Verificamos el estado 'revealed' (incluimos varias formas por si acaso)
    const isRevealed =
      secret.revealed || secret.is_revealed || secret.status === "revealed";

    return {
      ...secret,
      isRevealed,
      opponentId,
      index,
      opponentName: opponent?.name ?? `Jugador ${opponentId}`,
    };
  }, [selectedOpponentSecret, playersList]);

  const handleSelectOpponent = (opponentId) => {
    console.log("🎯 handleSelectOpponent called with:", opponentId);
    setSelectedOpponentId((prev) => {
      const newValue = String(prev) === String(opponentId) ? null : opponentId;
      console.log("🎯 selectedOpponentId updated:", prev, "→", newValue);
      return newValue;
    });
    
    // Si es un set de detective REQUEST_REVEAL, también guardar el objetivo
    if (isRequestRevealDetectiveSet.isSet) {
      if (String(targetPlayerForReveal) === String(opponentId)) {
        setTargetPlayerForReveal(null);
      } else {
        setTargetPlayerForReveal(opponentId);
      }
    }
  };

  const handleRequestReveal = () => {
    if (!selectedOpponentId) return;
    setShowConfirmRevealRequest(true);
  };

  const handleConfirmRevealRequest = async () => {
    if (!selectedOpponentId) return;

    const selectedOpponent = opponents.find(
      (p) => String(p.id) === String(selectedOpponentId)
    );
    console.log(
      "Seleccionando jugador objetivo:",
      selectedOpponent?.name ?? selectedOpponentId
    );

    try {
      const resp = await secretService.selectTarget({
        game_id: gameId,
        player_id: playerId,
        target_id: selectedOpponentId,
      });
      console.log("Respuesta seleccionar jugador:", resp);
    } catch (err) {
      console.error("Error al seleccionar jugador:", err);
    }

    setShowConfirmRevealRequest(false);
    setSelectedOpponentId(null);
    loadSecrets();
  };

  //--- para ROBAR SECRETO ---
  const handleStealSecretClick = () => {
    if (!selectedOpponentId) return;
    setShowConfirmStealSecret(true);
  };

  const handleConfirmStealSecret = async () => {
    if (!selectedOpponentSecretData) return;

    const { opponentId, index, type, opponentName } =
      selectedOpponentSecretData;
    
    console.log("🔍 Iniciando robo de secreto revelado con nueva función");
    console.log("📤 Parámetros:", {
      secretCard: type,
      secretIndex: index,
      victimPlayerId: opponentId
    });

    try {
      // Usar la nueva función que reutiliza la lógica de "And then there was one more..."
      await actions.handleStealRevealedSecret(
        type,           // secretCard (ej: "Secret", "Alibi")
        index,          // secretIndex
        opponentId      // victimPlayerId
      );
      
      console.log("✅ Secreto robado exitosamente");
      
      // Cerrar modal y limpiar selección
      setShowConfirmStealRevealedSecret(false);
      setSelectedOpponentSecret(null);
      
    } catch (err) {
      console.error("❌ Error al robar secreto:", err);
      alert(`Error al robar secreto: ${err.message || err}`);
    }
  };

  //---para PASAR UNA CARTA A LOS DEMAS JUGADORES EN UNA DIRECCION ---
/*   const handlePassHandCardClick = () => {
    if (!selectedOpponentId) return;
    setShowConfirmPassHandCard(true);
  };

  const handleConfirmPassHandCard = async () => {
    if (!selectedOpponentId) return;

    const opponentName = opponents.find(
      (p) => String(p.id) === String(selectedOpponentId)
    )?.name;

    try {
      // como se deberia ver el endpoint
      //const response = await cardService.PassHandCard({
      //   game_id: gameId,
      //   player_id: playerId,
      //   target_id: selectedOpponentId
      // });
      alert(`pasaste una carta a la mano de ${opponentName}.`);
    } catch (err) {
      console.error("Error al pasar una carta:", err);
    }

    setShowConfirmPassHandCard(false);
    setSelectedOpponentId(null);
  };

  // ===== HANDLERS PARA SELECTOR DE DETECTIVES =====
  const handleSelectDetectiveTarget = (targetId) => {
    setSelectedTargetId(targetId);
  };

  const handleConfirmDetectiveEffect = async () => {
    if (!selectedTargetId || !pendingEffect) return;

    console.log("🎯 Confirmando efecto detective para jugador:", selectedTargetId);

    try {
      await executeInteractiveEffect({
        targetPlayerId: selectedTargetId
      });
    } catch (error) {
      console.error("❌ Error ejecutando efecto detective:", error);
      alert("Error al ejecutar el efecto. Intenta nuevamente.");
    }
  };

  const handleCancelDetectiveEffect = () => {
    cancelPendingEffect();
    setShowDetectiveSelector(false);
    setSelectedTargetId(null);
  };

*/
  const handleStealRevealedSecretClick = () => {
    if (!selectedOpponentSecretData || !selectedOpponentSecretData.isRevealed)
      return;
    setShowConfirmStealRevealedSecret(true);
  }; 

  // Handlers para "And then there was one more..."
  const handleSecretSelected = (secret) => {
    console.log("🎯 Secreto seleccionado para 'And then there was one more':", secret);
    setSelectedSecretForOneMore(secret);
    setShowOneMoreSecretModal(false);
    setShowPlayerSelectionModal(true);
  };

  const handlePlayerSelected = async (player) => {
    if (!selectedSecretForOneMore || !player) return;

    console.log("🎯 Jugador destino seleccionado:", player);
    console.log("📤 Datos completos a enviar:", {
      secret_card: selectedSecretForOneMore.secretCard,
      origin_player_id: selectedSecretForOneMore.playerId,
      target_player_id: player.id,
      secret_index: selectedSecretForOneMore.index,
    });

    try {
      await actions.handleOneMoreSecret(
        selectedSecretForOneMore.secretCard,
        player.id,
        selectedSecretForOneMore.playerId,  // Agregar origin_player_id
        selectedSecretForOneMore.index       // Agregar secret_index
      );
      // Cerrar modales y limpiar estados
      setShowPlayerSelectionModal(false);
      setSelectedSecretForOneMore(null);
      setOneMoreSecretsData(null);
    } catch (err) {
      console.error("Error al aplicar 'And then there was one more':", err);
      alert(`Error al aplicar el efecto de la carta: ${err.message || err}`);
    }
  };

  const handleCancelOneMoreSecret = () => {
    setShowOneMoreSecretModal(false);
    setShowPlayerSelectionModal(false);
    setSelectedSecretForOneMore(null);
    setOneMoreSecretsData(null);
    actions.setPendingOneMoreSecretCard(null);
  };

  // Wrap original onDescartar to increment discardVersion after success
  const handleDescartar = async () => {
    const serverIds = selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer)
      .map((c) => String(c.serverId));

    // En desgracia social, solo puede descartar 1 carta a la vez
    if (inSocialDisgrace && serverIds.length > 1) {
      alert("En desgracia social solo puedes descartar 1 carta a la vez");
      return;
    }

    // En desgracia social, verificar que no haya descartado ya
    if (inSocialDisgrace && socialDisgraceDiscardCount >= 1) {
      alert("Ya descartaste una carta este turno");
      return;
    }

    // Incrementar ANTES de descartar para evitar race conditions
    if (inSocialDisgrace) {
      setSocialDisgraceDiscardCount((count) => count + 1);
    }

    const result = await onDescartar(serverIds);
    // If discard was successful, increment discardVersion
    if (result !== false) {
      setDiscardVersion((v) => v + 1);
    } else {
      // Si falló, revertir el contador
      if (inSocialDisgrace) {
        setSocialDisgraceDiscardCount((count) => Math.max(0, count - 1));
      }
    }
  };

  // Wrap onReponer para incrementar contador en desgracia social
  const handleReponer = async () => {
    // En desgracia social, verificar que no haya robado ya
    if (inSocialDisgrace && socialDisgraceDrawCount >= 1) {
      alert("Ya robaste una carta este turno");
      return;
    }

    // Incrementar ANTES para evitar race conditions
    if (inSocialDisgrace) {
      setSocialDisgraceDrawCount((count) => count + 1);
    }

    const result = await onReponer();

    // Si falló, revertir el contador
    if (result === false && inSocialDisgrace) {
      setSocialDisgraceDrawCount((count) => Math.max(0, count - 1));
    }
  };

  // Wrap takeDraftCard para incrementar contador en desgracia social
  const handleTakeDraftCard = async (cardId) => {
    // En desgracia social, verificar que no haya robado ya
    if (inSocialDisgrace && socialDisgraceDrawCount >= 1) {
      alert("Ya robaste una carta este turno");
      return;
    }

    // Incrementar ANTES para evitar race conditions
    if (inSocialDisgrace) {
      setSocialDisgraceDrawCount((count) => count + 1);
    }

    const result = await actions.takeDraftCard(cardId);

    // Si falló, revertir el contador
    if (result === false && inSocialDisgrace) {
      setSocialDisgraceDrawCount((count) => Math.max(0, count - 1));
    }
  };

  // Wrapper para toggleSelected que limita a 1 carta en desgracia social
  const handleToggleSelected = (cardId) => {
    if (inSocialDisgrace) {
      // Si ya hay una carta seleccionada y se intenta seleccionar otra
      if (selected.length > 0 && !selected.includes(cardId)) {
        // Deseleccionar todo y seleccionar la nueva
        setSelected([cardId]);
        return;
      }
    }
    // Comportamiento normal
    actions.toggleSelected(cardId);
  };

  const esJugableEvento = (cards) => {
    if (!cards || cards.length !== 1) return false;
    const type = cards[0].type;
    console.log("el tipo de la carta es ", type);
    // Asumo que 'SUSPICION' también se juega como un evento
    return type === "Dead card folly" || type === "SUSPICION";
  };

  const handleJugarEvent = async () => {};

  return (
    <div className="mesa-page fullscreen">
      <div className="mesa-frame fill">
        <div className="mesa-cloth fill" style={{ position: "relative" }}>
          {/* Badge de desgracia social */}
          {inSocialDisgrace && (
            <div
              style={{
                position: "absolute",
                top: "20px",
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 1000,
                background: "linear-gradient(135deg, #ff6b6b 0%, #c92a2a 100%)",
                color: "white",
                padding: "10px 24px",
                borderRadius: "12px",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)",
                fontSize: "18px",
                fontWeight: "bold",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                border: "2px solid rgba(255, 255, 255, 0.2)",
              }}
            >
              <span style={{ fontSize: "24px" }}>🥲</span>
              <span>En Desgracia Social</span>
              <span style={{ fontSize: "12px", opacity: 0.9 }}>
                (Solo podes descartar 1, alzar 1 y finalizar turno)
              </span>
            </div>
          )}

          <main
            style={{
              display: "flex",
              width: "100%",
              gap: "12px",
              justifyContent: "space-between",
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              padding: "20px",
            }}
          >
            <aside
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                paddingTop: "12px",
                width: "27%",
              }}
            >
              <div
                className="mesa-cards"
                style={{
                  //border: "2px solid rgba(232, 14, 28, 1)",
                  overflowY: "auto",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "flex-start",
                  alignContent: "flex-start",
                  gap: "8px",
                  width: "100%",
                  height: "100%",
                  padding: "12px",
                  background: "rgba(0,0,0,0.1)",
                  borderRadius: "12px",
                  cursor: "pointer",
                  gridColumn: "span 2", // ocupa dos columnas para quedar debajo
                }}
                title="Ver sets jugados"
                onClick={() => setShowSets(true)}
              >
                {normalizedMesaSets.length > 0 ? (
                  normalizedMesaSets.map((set, i) => (
                    <div
                      key={`set-${i}-${set.playerId}`}
                      style={{
                        background: "rgba(255,255,255,0.1)",
                        borderRadius: "8px",
                        padding: "6px",
                        marginBottom: "8px",
                      }}
                    >
                      <div
                        style={{
                          fontWeight: "bold",
                          marginBottom: "4px",
                          color: "#fff",
                        }}
                      >
                        {set.playerName || `Jugador ${set.playerId}`}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: "4px",
                          flexWrap: "wrap",
                        }}
                      >
                        {set.cards.map((c) => (
                          <Card key={c.id} label={c.label} w={70} h={100} />
                        ))}
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ opacity: 0.5, fontStyle: "italic" }}>
                    No hay sets jugados
                  </div>
                )}
              </div>
            </aside>
            <section
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                height: "100%",
                gap: "12px",
                justifyContent: "flex-end",
                flexGrow: 2,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                  alignItems: "center",
                }}
              >
                <TableCenter
                  remainingDeck={remainingDeck}
                  mesaSets={mesaSets}
                  onOpenSets={() => setShowSets(true)}
                  gameId={gameId}
                  playerId={playerId}
                  discardVersion={discardVersion}
                />
                <DraftView
                  draftCards={draftCards}
                  loading={draftLoading}
                  error={draftError}
                  myHand={myHand}
                  isMyTurn={isMyTurn}
                  takeDraftCard={handleTakeDraftCard}
                  draftSelected={state.draftSelected}
                  toggleDraftSelect={actions.toggleDraftSelect}
                  disableTake={inSocialDisgrace && socialDisgraceDrawCount >= 1}
                />
              </div>
              <div style={{ marginBottom: "10px" }}>
                <PlayerHand
                  hand={myHand}
                  selectedIds={selected}
                  onToggle={handleToggleSelected}
                  secrets={mySecrets}
                  showOwnSecrets={true}
                  onDescartar={handleDescartar}
                  onJugarSet={handleJugarSet}
                  onReponer={handleReponer}
                  onPassAction={() => console.log("Pasar acción")}
                  onEndTurn={onEndTurn}
                  needToFull={needToFull}
                  isMyTurn={isMyTurn}
                  loading={loading}
                  errorText={error}
                  disableDraw={disableDraw}
                  disablePass={false}
                  disableDiscard={disableDiscard}
                  disableEndTurn={disableEndTurn}
                  onSecretSelect={handleSelectMySecret}
                  selectedSecretIndex={selectedMySecretIndex}
                  revealedSecretIndexes={myRevealedSecretIndexes}
                  allowSelectRevealed={isParkerPyneSet || (pendingDetectiveCard?.type === 'HIDE_SECRET')}
                  onJugarEvent={() => onJugarEvent(null)}
                  disableJugarEvent={state.disableJugarEvent || inSocialDisgrace}
                  disableJugarSet={
                    disablePlaySet ||
                    (isPoirotOrMissMarpleSet && !secretToRevealAfterSet) ||
                    (isRequestRevealDetectiveSet.isSet && !targetPlayerForReveal) ||
                    (isParkerPyneSet && !secretToHideAfterSet)
                  }
                  hasSecretToReveal={secretToRevealAfterSet !== null}
                  playSetButtonText={
                    secretToRevealAfterSet !== null 
                      ? "Jugar Set y Revelar Secreto"
                      : secretToHideAfterSet !== null
                      ? "Jugar Parker Pyne y Ocultar Secreto"
                      : targetPlayerForReveal !== null
                      ? `Solicitar Revelación a ${opponents.find(p => p.id === targetPlayerForReveal)?.name || 'jugador'}`
                      : "Jugar Set"
                  }
                />
              </div>
            </section>
            <aside
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                paddingTop: "12px",
                width: "27%",
              }}
            >
              <p></p>
            </aside>
          </main>

          {/* Rivales: fila horizontal fija en la parte superior */}
          {opponents.length > 0 && (
            <div
              style={{
                position: "absolute",
                top: 12,
                left: "50%",
                transform: "translateX(-50%)",
                display: "flex",
                gap: 24,
                alignItems: "flex-start",
                zIndex: 5,
              }}
            >
              {opponents.map((p, idx) => (
                <OpponentHud
                  key={p.id ?? idx}
                  player={p}
                  rot={0}
                  isTurn={p.name === currentPlayerName}
                  onSecretSelect={handleSelectOpponentSecret}
                  selectedSecret={selectedOpponentSecret}
                  onPlayerSelect={handleSelectOpponent}
                  selectedPlayerId={selectedOpponentId}
                  murdererInfo={murdererInfo}
                  accompliceInfo={accompliceInfo}
                  goldenSecret={goldenSecret}
                />
              ))}
            </div>
          )}

          {/* Mensaje de ayuda para Poirot/Miss Marple */}
          {isPoirotOrMissMarpleSet && selected.length > 0 && !secretToRevealAfterSet && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(233, 30, 99, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(233, 30, 99, 0.6)",
                zIndex: 1500,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              Selecciona un secreto de un rival para revelar
            </div>
          )}
          
          {/* Mensaje de ayuda para Parker Pyne */}
          {isParkerPyneSet && selected.length > 0 && !secretToHideAfterSet && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(218, 165, 32, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(218, 165, 32, 0.6)",
                zIndex: 1500,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              Selecciona un secreto REVELADO (tuyo o de un rival) para ocultarlo
            </div>
          )}
          
          {/* Mensaje de ayuda para detectives REQUEST_REVEAL */}
          {isRequestRevealDetectiveSet.isSet && selected.length > 0 && !targetPlayerForReveal && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(76, 175, 80, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(76, 175, 80, 0.6)",
                zIndex: 1500,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              🕵️ Selecciona un jugador rival haciendo clic en su nombre
            </div>
          )}
          
          {/* Mensaje cuando hay carta detective REVEAL_SECRET pendiente de agregar */}
          {pendingDetectiveCard && pendingDetectiveCard.type === 'REVEAL_SECRET' && !secretToRevealAfterSet && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(233, 30, 99, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(233, 30, 99, 0.6)",
                zIndex: 1501,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              🔍 Ahora selecciona el secreto que quieres revelar con {pendingDetectiveCard.cardId}
            </div>
          )}
          
          {/* Mensaje cuando hay carta detective REQUEST_REVEAL pendiente de agregar */}
          {pendingDetectiveCard && pendingDetectiveCard.type === 'REQUEST_REVEAL' && !selectedOpponentId && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(76, 175, 80, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(76, 175, 80, 0.6)",
                zIndex: 1501,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              🕵️ Ahora selecciona un jugador rival haciendo clic en su nombre para solicitar revelación
            </div>
          )}
          
          {/* Mensaje cuando hay Parker Pyne (HIDE_SECRET) pendiente de agregar */}
          {pendingDetectiveCard && pendingDetectiveCard.type === 'HIDE_SECRET' && !secretToHideAfterSet && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(156, 39, 176, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(156, 39, 176, 0.6)",
                zIndex: 1501,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
              }}
            >
              🔒 Ahora selecciona un secreto REVELADO que quieres ocultar con Parker Pyne
            </div>
          )}

          {/* 🎭 Mensaje cuando hay Ariadne Oliver pendiente (el dueño del set debe elegir secreto) */}
          {ariadneRevealRequest && selectedMySecretIndex === null && (
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -50%)",
                background: "rgba(156, 39, 176, 0.95)",
                color: "white",
                padding: "20px 30px",
                borderRadius: "12px",
                fontSize: "18px",
                fontWeight: "bold",
                textAlign: "center",
                boxShadow: "0 8px 24px rgba(156, 39, 176, 0.6)",
                zIndex: 1501,
                border: "3px solid rgba(255, 255, 255, 0.3)",
                animation: "pulse 2s infinite",
                lineHeight: "1.5",
              }}
            >
              🎭 {ariadneRevealRequest.requesterName} agregó Ariadne Oliver a tu set<br />
              Selecciona uno de TUS secretos para revelar
            </div>
          )}

          {/* Contenedor de botones flotantes */}
          {(selectedMySecretIndex !== null ||
            selectedOpponentSecretData || // Usamos la nueva variable
            selectedOpponentId ||
            pendingDetectiveCard ||
            justAddedRequestRevealCard) && ( // Mostrar también cuando se acaba de agregar carta REQUEST_REVEAL
            <div
              style={{
                position: "absolute",
                bottom: 24,
                left: "50%",
                transform: "translateX(-50%)",
                display: "flex",
                gap: 12,
                zIndex: 1000,
              }}
            >
              {/* Botón: Revelar mi Secreto (se queda igual) */}
              {selectedMySecretIndex !== null && (
                <button
                  onClick={handleRevealMySecret}
                  style={{
                    padding: "10px 18px",
                    background: "linear-gradient(135deg, #1e88e5, #1565c0)",
                    color: "white",
                    border: "2px solid rgba(30, 136, 229, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "14px",
                    fontWeight: 600,
                    boxShadow: "0 4px 12px rgba(30, 136, 229, 0.4)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(30, 136, 229, 0.6)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(30, 136, 229, 0.4)";
                  }}
                >
                  {revealRequestFrom
                    ? `Revelar Secreto Pedido por ${revealRequestFrom.requesterName}`
                    : "Revelar mi Secreto"}
                </button>
              )}

              {/* Botón: Revelar Secreto de Rival (SI NO está revelado) */}
              {/* Solo mostrar si NO es un set de Poirot/Miss Marple con cartas seleccionadas */}
              {selectedOpponentSecretData &&
                !selectedOpponentSecretData.isRevealed && 
                !isPoirotOrMissMarpleSet && 
                !pendingDetectiveCard && ( // No mostrar si hay carta detective pendiente
                  <button
                    onClick={handleRevealOpponentSecret}
                    style={{
                      padding: "10px 18px",
                      background: "linear-gradient(135deg, #1e88e5, #1565c0)", // Azul
                      color: "white",
                      border: "2px solid rgba(30, 136, 229, 0.5)",
                      borderRadius: "10px",
                      cursor: "pointer",
                      fontSize: "14px",
                      fontWeight: 600,
                      boxShadow: "0 4px 12px rgba(30, 136, 229, 0.4)",
                      transition: "all 0.2s",
                      whiteSpace: "nowrap",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = "translateY(-2px)";
                      e.currentTarget.style.boxShadow =
                        "0 6px 16px rgba(30, 136, 229, 0.6)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = "translateY(0)";
                      e.currentTarget.style.boxShadow =
                        "0 4px 12px rgba(30, 136, 229, 0.4)";
                    }}
                  >
                    Revelar Secreto de{" "}
                    {selectedOpponentSecretData.opponentName ?? "Rival"}
                  </button>
                )}
              
              {/* Botón: Agregar Carta Detective REVEAL_SECRET y Revelar Secreto */}
              {pendingDetectiveCard && pendingDetectiveCard.type === 'REVEAL_SECRET' && secretToRevealAfterSet && (
                <button
                  onClick={handleConfirmAddDetectiveCard}
                  style={{
                    padding: "12px 20px",
                    background: "linear-gradient(135deg, #e91e63, #c2185b)",
                    color: "white",
                    border: "2px solid rgba(233, 30, 99, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "15px",
                    fontWeight: 700,
                    boxShadow: "0 4px 12px rgba(233, 30, 99, 0.6)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                    animation: "pulse-pink 2s ease-in-out infinite",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px) scale(1.05)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(233, 30, 99, 0.8)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0) scale(1)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(233, 30, 99, 0.6)";
                  }}
                >
                  🔍 Agregar {pendingDetectiveCard.cardId} y Revelar Secreto
                </button>
              )}
              
              {/* Botón: Agregar Carta Detective REQUEST_REVEAL y Solicitar Revelación */}
              {pendingDetectiveCard && pendingDetectiveCard.type === 'REQUEST_REVEAL' && selectedOpponentId && (
                <button
                  onClick={handleConfirmAddRequestRevealCard}
                  style={{
                    padding: "12px 20px",
                    background: "linear-gradient(135deg, #4caf50, #388e3c)",
                    color: "white",
                    border: "2px solid rgba(76, 175, 80, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "15px",
                    fontWeight: 700,
                    boxShadow: "0 4px 12px rgba(76, 175, 80, 0.6)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                    animation: "pulse-green 2s ease-in-out infinite",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px) scale(1.05)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(76, 175, 80, 0.8)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0) scale(1)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(76, 175, 80, 0.6)";
                  }}
                >
                  🕵️ Agregar {pendingDetectiveCard.cardId} y Solicitar Revelación a {opponents.find(p => p.id === selectedOpponentId)?.name || 'jugador'}
                </button>
              )}
              
              {/* Botón: Agregar Parker Pyne (HIDE_SECRET) y Ocultar Secreto */}
              {pendingDetectiveCard && pendingDetectiveCard.type === 'HIDE_SECRET' && secretToHideAfterSet && (
                <button
                  onClick={handleConfirmAddParkerPyneCard}
                  style={{
                    padding: "12px 20px",
                    background: "linear-gradient(135deg, #9c27b0, #7b1fa2)",
                    color: "white",
                    border: "2px solid rgba(156, 39, 176, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "15px",
                    fontWeight: 700,
                    boxShadow: "0 4px 12px rgba(156, 39, 176, 0.6)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                    animation: "pulse-purple 2s ease-in-out infinite",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px) scale(1.05)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(156, 39, 176, 0.8)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0) scale(1)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(156, 39, 176, 0.6)";
                  }}
                >
                  🔒 Agregar Parker Pyne y Ocultar Secreto
                </button>
              )}

              {/* 🎭 Botón: Agregar Ariadne Oliver con revelación del secreto del dueño del set */}
              {ariadneRevealRequest && selectedMySecretIndex !== null && (
                <button
                  onClick={handleConfirmAddAriadneCard}
                  style={{
                    padding: "12px 20px",
                    background: "linear-gradient(135deg, #9c27b0, #7b1fa2)",
                    color: "white",
                    border: "2px solid rgba(156, 39, 176, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "15px",
                    fontWeight: 700,
                    boxShadow: "0 4px 12px rgba(156, 39, 176, 0.6)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                    animation: "pulse-purple 2s ease-in-out infinite",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px) scale(1.05)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(156, 39, 176, 0.8)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0) scale(1)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(156, 39, 176, 0.6)";
                  }}
                >
                  🎭 Revelar mi Secreto por Ariadne Oliver
                </button>
              )}
              {/* Botón: Robar Secreto de Rival (SI SÍ está revelado) */}
              {selectedOpponentSecretData &&
                selectedOpponentSecretData.isRevealed && (
                  <button
                    onClick={handleStealRevealedSecretClick}
                    style={{
                      padding: "10px 18px",
                      background:
                        "linear-gradient(135deg, #380c61ff, #4e0a6dff)",
                      color: "white",
                      border: "2px solid rgba(67, 11, 99, 0.5)",
                      borderRadius: "10px",
                      cursor: "pointer",
                      fontSize: "14px",
                      fontWeight: 600,
                      boxShadow: "0 4px 12px rgba(112, 32, 158, 0.62)",
                      transition: "all 0.2s",
                      whiteSpace: "nowrap",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = "translateY(-2px)";
                      e.currentTarget.style.boxShadow =
                        "0 6px 16px rgba(112, 32, 158, 0.8)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = "translateY(0)";
                      e.currentTarget.style.boxShadow =
                        "0 4px 12px rgba(112, 32, 158, 0.62)";
                    }}
                  >
                    Robar Secreto de{" "}
                    {selectedOpponentSecretData.opponentName ?? "Rival"}
                  </button>
                )}
              
              {/* Botón: Activar efecto REQUEST_REVEAL después de agregar carta al set */}
              {justAddedRequestRevealCard && (
                <button
                  onClick={async () => {
                    try {
                      console.log("🎯 Activando efecto REQUEST_REVEAL:", justAddedRequestRevealCard);
                      
                      // Seleccionar el target player
                      await secretService.selectTarget({
                        game_id: gameId,
                        player_id: Number(playerId),
                        target_id: Number(justAddedRequestRevealCard.targetPlayerId)
                      });
                      
                      console.log("✅ Efecto REQUEST_REVEAL activado exitosamente");
                      
                      // Limpiar estados
                      setJustAddedRequestRevealCard(null);
                      setTargetPlayerForReveal(null);
                    } catch (err) {
                      console.error("Error al activar efecto REQUEST_REVEAL:", err);
                    }
                  }}
                  style={{
                    padding: "12px 20px",
                    background: "linear-gradient(135deg, #4caf50, #388e3c)",
                    color: "white",
                    border: "2px solid rgba(76, 175, 80, 0.5)",
                    borderRadius: "10px",
                    cursor: "pointer",
                    fontSize: "15px",
                    fontWeight: 700,
                    boxShadow: "0 4px 12px rgba(76, 175, 80, 0.6)",
                    transition: "all 0.2s",
                    whiteSpace: "nowrap",
                    animation: "pulse-green 2s ease-in-out infinite",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = "translateY(-2px) scale(1.05)";
                    e.currentTarget.style.boxShadow =
                      "0 6px 16px rgba(76, 175, 80, 0.8)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = "translateY(0) scale(1)";
                    e.currentTarget.style.boxShadow =
                      "0 4px 12px rgba(76, 175, 80, 0.6)";
                  }}
                >
                  🕵️ Solicitar Revelación de {justAddedRequestRevealCard.cardName} a {opponents.find(p => p.id === justAddedRequestRevealCard.targetPlayerId)?.name || 'jugador'}
                </button>
              )}

              
            </div>
          )}

          

          {showTurnEnded && (
            <div className="turn-ended-overlay">
              <div className="turn-ended-message">
                <h2>¡Finalizaste tu turno!</h2>
              </div>
            </div>
          )}

          <EndOverlay
            visible={showEndOverlay || finished}
            winner={endGameWinner || winner}
            reason={endGameReason || victoryType}
            onBackToLobby={goToGameList}
          />

          {/* Modal de sets jugados */}
          {showSets && (
            <div
              onClick={() => setShowSets(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0,0,0,0.7)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 100,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#1b1b1b",
                  color: "#fff",
                  width: "82%",
                  maxWidth: "1100px",
                  maxHeight: "80vh",
                  borderRadius: "12px",
                  overflowY: "auto",
                  padding: "20px",
                  boxShadow: "0 10px 30px rgba(0,0,0,.5)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "10px",
                  }}
                >
                  <h2 style={{ margin: 0 }}>Sets jugados</h2>
                  <button
                    onClick={() => setShowSets(false)}
                    style={{
                      background: "#333",
                      color: "#fff",
                      border: "none",
                      borderRadius: "8px",
                      padding: "6px 10px",
                      cursor: "pointer",
                    }}
                  >
                    Cerrar
                  </button>
                </div>

                <PlayedSets
                  grouped={state.playedSetsGrouped}
                  allSets={state.playedSets}
                  loading={state.playedSetsLoading}
                  error={state.playedSetsError}
                  currentPlayerId={Number(playerId)}
                  onStealSet={actions.onStealSet}
                  playerHand={state.myHand}
                  onAddCard={(setInfo) => setSetToAddCard(setInfo)}
                />
              </div>

              {setToAddCard && (
                <div
                  onClick={() => setSetToAddCard(null)}
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "rgba(0,0,0,0.6)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    zIndex: 200,
                  }}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      background: "#1b1b1b",
                      padding: "20px",
                      borderRadius: "10px",
                      width: "600px",
                      maxHeight: "80vh",
                      overflowY: "auto",
                      color: "white",
                      position: "relative",
                    }}
                  >
                    <h3>Seleccioná una carta para agregar al set</h3>
                    
                    <div
                      style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}
                    >
                      {myHand.map((card) => {
                        return (
                          <button
                            key={card.id}
                            onClick={() => {
                              handleConfirmAddCard(setToAddCard, card);
                            }}
                            style={{
                              background: "#333",
                              color: "#fff",
                              padding: "10px 14px",
                              border: "1px solid #555",
                              borderRadius: "6px",
                              cursor: "pointer",
                            }}
                          >
                            {card.t}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      onClick={() => setSetToAddCard(null)}
                      style={{
                        marginTop: "15px",
                        background: "#444",
                        color: "#fff",
                        padding: "6px 10px",
                        border: "none",
                        borderRadius: "8px",
                        cursor: "pointer",
                      }}
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {state.eventToPlay && state.eventToPlay.t === "Dead card folly" && (
            <div className="modal-overlay">
              <div className="modal-content">
                <h3>Jugar "Dead Card Folly"</h3>
                <p>Elige la dirección para pasar las cartas:</p>
                <button onClick={() => onJugarEvent({ direction: "left" })}>
                  Pasar a la Izquierda
                </button>
                <button onClick={() => onJugarEvent({ direction: "right" })}>
                  Pasar a la Derecha
                </button>
                <button onClick={cancelEvent}>
                  {" "}
                  {/* Usa la acción del hook */}
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/*Modal del gestor de secretos */}
          {showSecretsManager && (
            <SecretsManager
              gameId={gameId}
              playerId={playerId}
              onClose={() => setShowSecretsManager(false)}
              revealRequestFrom={revealRequestFrom}
              onRevealRequestComplete={() => {
                setRevealRequestFrom(null);
                setRequestedRevealMessage(null);
              }}
            />
          )}

          {/* Animación de revelación de rol */}
          {showRoleReveal && (
            <RoleReveal
              myRole={myRole}
              murdererInfo={murdererInfo}
              accompliceInfo={accompliceInfo}
              totalPlayers={playersList.length}
              onClose={() => setShowRoleReveal(false)}
            />
          )}

          {/* Modal de confirmación: Revelar mi secreto */}
          {showConfirmRevealMySecret && (
            <div
              onClick={() => setShowConfirmRevealMySecret(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#2b0a0a",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #8b0000",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  ¿Revelar tu secreto?
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  ¿Estás seguro de que quieres revelar tu secreto{" "}
                  <strong>{mySecrets[selectedMySecretIndex]}</strong>?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmRevealMySecret}
                    style={{
                      padding: "12px 24px",
                      background: "#28a745",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#218838")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#28a745")
                    }
                  >
                    Sí, revelar
                  </button>
                  <button
                    onClick={() => setShowConfirmRevealMySecret(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal de confirmación: Revelar secreto solicitado por otro jugador */}
          {showConfirmRevealRequested && revealRequestFrom && (
            <div
              onClick={() => setShowConfirmRevealRequested(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#2b0a0a",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #8b0000",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  Revelar secreto solicitado
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  <strong>{revealRequestFrom.requesterName}</strong> te pidió que reveles un secreto.
                  <br />
                  ¿Revelar <strong>{mySecrets[selectedMySecretIndex]}</strong>?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmRevealRequested}
                    style={{
                      padding: "12px 24px",
                      background: "#28a745",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#218838")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#28a745")
                    }
                  >
                    Sí, revelar
                  </button>
                  <button
                    onClick={() => setShowConfirmRevealRequested(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal de confirmación: Revelar secreto específico de rival */}
          {showConfirmRevealOpponentSecret && selectedOpponentSecret && (
            <div
              onClick={() => setShowConfirmRevealOpponentSecret(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#2b0a0a",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #8b0000",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  ¿Revelar secreto del rival?
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  ¿Estás seguro de que quieres revelar el secreto{" "}
                  <strong>#{selectedOpponentSecret.index + 1}</strong> de{" "}
                  <strong>
                    {opponents.find(
                      (p) =>
                        String(p.id) ===
                        String(selectedOpponentSecret.opponentId)
                    )?.name ?? "este jugador"}
                  </strong>
                  ?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmRevealOpponentSecret}
                    style={{
                      padding: "12px 24px",
                      background: "#28a745",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#218838")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#28a745")
                    }
                  >
                    Sí, revelar
                  </button>
                  <button
                    onClick={() => setShowConfirmRevealOpponentSecret(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal de confirmación: Pedir revelar secreto */}
          {showConfirmRevealRequest && (
            <div
              onClick={() => setShowConfirmRevealRequest(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#2b0a0a",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #8b0000",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  ¿Estás seguro?
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  ¿Quieres pedirle a{" "}
                  <strong>
                    {opponents.find(
                      (p) => String(p.id) === String(selectedOpponentId)
                    )?.name ?? "este jugador"}
                  </strong>{" "}
                  que revele uno de sus secretos?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmRevealRequest}
                    style={{
                      padding: "12px 24px",
                      background: "#28a745",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#218838")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#28a745")
                    }
                  >
                    Sí, pedir revelar
                  </button>
                  <button
                    onClick={() => setShowConfirmRevealRequest(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {showConfirmStealRevealedSecret && selectedOpponentSecretData && (
            <div
              onClick={() => setShowConfirmStealRevealedSecret(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#330841ff",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #781092ff",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  ¿Robar Secreto Revelado?
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  ¿Estás seguro de que quieres robar el secreto{" "}
                  <strong>
                    "{selectedOpponentSecretData.type ?? "Secret"}"
                  </strong>{" "}
                  de{" "}
                  <strong>
                    {selectedOpponentSecretData.opponentName ?? "este jugador"}
                  </strong>
                  ?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmStealSecret}
                    style={{
                      padding: "12px 24px",
                      background: "#9012afff", // Color confirmar morado
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#6a0997ff")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#9012afff")
                    }
                  >
                    Sí, robar secreto
                  </button>
                  <button
                    onClick={() => setShowConfirmStealRevealedSecret(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal de confirmación: pasar una carta al rival  */}
          {showConfirmPassHandCard && (
            <div
              onClick={() => setShowConfirmPassHandCard(false)}
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0, 0, 0, 0.75)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 150,
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  background: "#2f240a",
                  color: "white",
                  padding: "30px",
                  borderRadius: "12px",
                  border: "2px solid #f57f17",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3
                  style={{
                    margin: "0 0 16px 0",
                    color: "#f0eade",
                    fontSize: "1.5rem",
                  }}
                >
                  ¿Pasar Carta al rival?
                </h3>
                <p
                  style={{
                    margin: "0 0 24px 0",
                    lineHeight: 1.5,
                    fontSize: "1.1rem",
                  }}
                >
                  ¿Estás seguro de que quieres pasar una carta a la mano de{" "}
                  <strong>
                    {opponents.find(
                      (p) => String(p.id) === String(selectedOpponentId)
                    )?.name ?? "este jugador"}
                  </strong>
                  ?
                </p>
                <div
                  style={{ display: "flex", gap: 16, justifyContent: "center" }}
                >
                  <button
                    onClick={handleConfirmPassHandCard}
                    style={{
                      padding: "12px 24px",
                      background: "#f57f17",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#e65100")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#f57f17")
                    }
                  >
                    Sí, pasar carta
                  </button>
                  <button
                    onClick={() => setShowConfirmPassHandCard(false)}
                    style={{
                      padding: "12px 24px",
                      background: "#6c757d",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = "#5a6268")
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = "#6c757d")
                    }
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Selector de Detective para REQUEST_REVEAL_SECRET */}
          {showDetectiveSelector && (
            <div
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: "rgba(0, 0, 0, 0.7)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 9999,
              }}
              onClick={handleCancelDetectiveEffect}
            >
              <div onClick={(e) => e.stopPropagation()}>
                <DetectiveTargetSelector
                  opponents={opponents}
                  onSelect={handleSelectDetectiveTarget}
                  selectedId={selectedTargetId}
                  onConfirm={handleConfirmDetectiveEffect}
                  loading={false}
                  message={detectiveEffectMessage}
                />
              </div>
            </div>
          )}

          {state.showDiscardModal && (
            <DiscardModal
              gameId={gameId}
              playerId={playerId}
              n={5}
              pickMode={true}
              onClose={() => actions.setShowDiscardModal(false)}
              onPick={actions.handlePickDiscardCard}
            />
          )}

          {/* Modales para "And then there was one more..." */}
          {showOneMoreSecretModal && oneMoreSecretsData && (
            <>
              {console.log("📋 Renderizando OneMoreSecretModal", {
                show: showOneMoreSecretModal,
                oneMoreSecretsData,
                playersListLength: playersList?.length,
              })}
              <OneMoreSecretModal
                show={showOneMoreSecretModal}
                allPlayersSecrets={oneMoreSecretsData}
                playersList={playersList}
                onSelectSecret={handleSecretSelected}
                onCancel={handleCancelOneMoreSecret}
              />
            </>
          )}

          {showPlayerSelectionModal && selectedSecretForOneMore && (
            <PlayerSelectionModal
              show={showPlayerSelectionModal}
              selectedSecret={selectedSecretForOneMore}
              playersList={playersList}
              currentPlayerId={playerId}
              onSelectPlayer={handlePlayerSelected}
              onCancel={handleCancelOneMoreSecret}
            />
          )}

          {/* Modal para 'Cards off the table' */}
          {showCardsOffTheTableModal && (
            <CardsOffTheTableModal
              show={true}
              playersList={playersList.filter(p => p.id !== playerId)}
              currentPlayerId={playerId}
              onSelectPlayer={handleCardsOffTheTableConfirm}
              onCancel={() => setShowCardsOffTheTableModal(false)}
            />
          )}
        </div>
      </div>

      {/* Notificación de secreto revelado */}
      {revealNotification && (
        <SecretRevealNotification
          playerName={revealNotification.playerName}
          secret={revealNotification.secret}
          isMurderer={revealNotification.isMurderer}
          isAccomplice={revealNotification.isAccomplice}
          isSocialDisgrace={revealNotification.isSocialDisgrace}
          onComplete={() => setRevealNotification(null)}
        />
      )}

      {/* Modal para Cards off the table (ALERTA para el objetivo) */}
      {/* Forzar renderizado del modal para depuración visual */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        background: showCardsOffTheTableAlert ? 'rgba(0,0,0,0.7)' : 'transparent',
        display: showCardsOffTheTableAlert ? 'flex' : 'none',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 3000
      }}>
        {showCardsOffTheTableAlert && (
          <div style={{
            background: '#23272f', // oscuro
            borderRadius: '16px',
            padding: '32px 40px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
            textAlign: 'center',
            maxWidth: 400
          }}>
            {/* El texto y botón deben ser claros para contraste */}
            {console.log('[MODAL][CardsOffTheTable] Render modal. showCardsOffTheTableAlert:', showCardsOffTheTableAlert, 'msg:', cardsOffTheTableMsg)}
            <h2 style={{color: '#ffe066', marginBottom: 16}}>¡Atención!</h2>
            <div style={{fontSize: 18, marginBottom: 24, color: '#fffbe6'}}>{cardsOffTheTableMsg}</div>
            <button
              style={{
                background: '#ffe066', // amarillo como el título
                color: '#23272f', // oscuro para contraste
                border: 'none',
                borderRadius: 8,
                padding: '10px 28px',
                fontSize: 16,
                cursor: 'pointer',
                fontWeight: 'bold'
              }}
              onClick={() => setShowCardsOffTheTableAlert(false)}
            >
              OK
            </button>
          </div>
        )}
      </div>
      {/* Mensaje flotante: Esperando revelación de secreto */}
      {waitingRevealMessage && (
        <div
          style={{
            position: "fixed",
            top: "20px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(30, 136, 229, 0.95)",
            color: "white",
            padding: "16px 32px",
            borderRadius: "12px",
            fontSize: "16px",
            fontWeight: "bold",
            boxShadow: "0 8px 24px rgba(30, 136, 229, 0.6)",
            zIndex: 2000,
            border: "2px solid rgba(255, 255, 255, 0.3)",
            animation: "pulse 2s infinite",
          }}
        >
          🕵️ {waitingRevealMessage}
        </div>
      )}

      {/* Mensaje flotante: Te solicitaron revelar secreto */}
      {requestedRevealMessage && (
        <div
          style={{
            position: "fixed",
            top: "20px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(233, 30, 99, 0.95)",
            color: "white",
            padding: "16px 32px",
            borderRadius: "12px",
            fontSize: "16px",
            fontWeight: "bold",
            boxShadow: "0 8px 24px rgba(233, 30, 99, 0.6)",
            zIndex: 2000,
            border: "2px solid rgba(255, 255, 255, 0.3)",
            animation: "pulse 2s infinite",
          }}
        >
          🔍 {requestedRevealMessage}
        </div>
      )}
    </div>
  );
}
>>>>>>> Stashed changes
