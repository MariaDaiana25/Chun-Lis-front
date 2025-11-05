import React, { useMemo, useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "../styles/mesa.css";

import { useMesaGame } from "../hooks/useMesaGame.js";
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
import secretService from "../services/secretService.js";
import Card from "../components/Card.jsx";
import WSService from "../services/WSService.js";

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
  } = state;

  const {
    onReponer,
    onDescartar,
    onJugarSet,
    onEndTurn,
    onAddCardSet,
    refreshPlayedSets,
    setDraftCards,
    loadAllPlayersSecrets,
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
      allPlayersSecretsKeys: Object.keys(allPlayersSecrets || {})
    });
  }, [myHand, mySecrets, myRole, murdererInfo, accompliceInfo, allPlayersSecrets]);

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

  // Estados para desgracia social
  const [socialDisgraceNotification, setSocialDisgraceNotification] = useState(null); // { playerName, type: "social_disgrace" | "forever_social_disgrace" }
  const [localPlayerInDisgrace, setLocalPlayerInDisgrace] = useState(false);
  const [disgraceQueue, setDisgraceQueue] = useState([]); // Cola de notificaciones de desgracia
  const [isShowingDisgraceNotification, setIsShowingDisgraceNotification] = useState(false);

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

  useEffect(() => {
    if (!showSets) return;
    const onKey = (e) => e.key === "Escape" && setShowSets(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSets]);

  // Cargar lista de jugadores y refrescar periódicamente
  useEffect(() => {
    if (!gameId) return;
    let cancelled = false;
    const loadPlayers = async () => {
      try {
        const baseUrl =
          import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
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
        if (!cancelled) setPlayersList(Array.isArray(data) ? data : []);
      } catch (e) {
        console.warn("No se pudieron cargar players:", e);
        if (!cancelled) setPlayersList([]);
      }
    };

    loadPlayers();
    // Aumentar intervalo a 10 segundos para reducir carga
    const id = setInterval(loadPlayers, 10000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [gameId, playerId]);

  // Cargar secretos de todos los jugadores solo UNA VEZ cuando se detecta el rol
  useEffect(() => {
    if ((myRole === "murderer" || myRole === "accomplice") && playersList.length > 0) {
      console.log("🔍 Cargando secretos de todos los jugadores (única vez)");
      loadAllPlayersSecrets(playersList);
    }
    // Solo depende de myRole - se ejecuta una vez cuando el rol cambia de null a murderer/accomplice
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myRole]);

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
      roleRevealShown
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

  // Procesar cola de notificaciones de desgracia social
  useEffect(() => {
    // Solo procesar si no hay notificación activa Y hay elementos en la cola
    if (isShowingDisgraceNotification || disgraceQueue.length === 0) return;

    // Tomar la primera notificación de la cola
    const nextNotification = disgraceQueue[0];
    setIsShowingDisgraceNotification(true);
    
    // Mostrar la notificación
    setSocialDisgraceNotification(nextNotification);

    // Determinar duración según el tipo o usar duración personalizada
    let duration = 4000; // Por defecto
    if (nextNotification.duration) {
      duration = nextNotification.duration;
    } else if (nextNotification.type === "forever_social_disgrace") {
      duration = 5000;
    } else if (nextNotification.type === "removed") {
      duration = 3000;
    }

    // Ocultar y pasar a la siguiente después de la duración
    const timeoutId = setTimeout(() => {
      setSocialDisgraceNotification(null);
      setIsShowingDisgraceNotification(false);
      // Remover de la cola usando callback para evitar dependencia
      setDisgraceQueue(prev => prev.slice(1));
    }, duration);

    // Cleanup: cancelar timeout si el componente se desmonta
    return () => clearTimeout(timeoutId);
  }, [disgraceQueue.length, isShowingDisgraceNotification]);

  // Detectar victoria/derrota por desgracia social
  useEffect(() => {
    if (!playersList || playersList.length === 0 || finished) return;

    const currentPlayer = playersList.find(p => String(p.id) === String(playerId));
    if (!currentPlayer) return;

    // Obtener todos los jugadores excepto el asesino
    const playersExceptMurderer = playersList.filter(p => {
      // Identificar al asesino por su rol o por murdererInfo
      const isMurderer = 
        (murdererInfo && String(p.id) === String(murdererInfo.playerId)) ||
        (myRole === "murderer" && String(p.id) === String(playerId));
      return !isMurderer;
    });

    // Verificar si TODOS los jugadores (excepto asesino) están en desgracia
    const allInDisgrace = playersExceptMurderer.length > 0 && 
      playersExceptMurderer.every(p => p.is_in_social_disgrace === true);

    if (allInDisgrace && !showEndOverlay) {
      console.log("🏆 Todos en desgracia social - Fin del juego");
      
      // ESPERAR a que terminen todas las animaciones de desgracia social
      // (secreto revelado + notificación de desgracia = hasta 9 segundos)
      setTimeout(() => {
        // Si el jugador actual es el asesino, ganó
        if (myRole === "murderer") {
          setShowEndOverlay(true);
          setEndGameWinner(currentPlayer.name);
          setEndGameReason("social_disgrace_victory");
          setVictoryType("social_disgrace");
        } else {
          // Si no es el asesino, perdió
          setShowEndOverlay(true);
          setEndGameWinner(murdererInfo?.playerName || "El Asesino");
          setEndGameReason("social_disgrace_defeat");
        }

        // Notificar al backend para finalizar el juego
        setTimeout(async () => {
          try {
            const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
            await fetch(`${baseUrl}/game/${gameId}/finish-game`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Player-Id": String(playerId),
              },
            });
          } catch (error) {
            console.error("Error al finalizar juego por desgracia social:", error);
          }
        }, 1000);
      }, 6000); // Esperar 6 segundos para que se vean todas las animaciones
    }
  }, [playersList, playerId, myRole, murdererInfo, finished, showEndOverlay, gameId]);

  // Conectar WebSocket y escuchar eventos de secretos revelados
  useEffect(() => {
    if (!gameId) return;

    WSService.connect(gameId);

    // Escuchar evento de secreto revelado
    const handleSecretRevealed = (data) => {
      // Si el secreto revelado pertenece al jugador actual, actualizar myRevealedSecretIndexes
      if (String(data.player_id) === String(playerId)) {
        setMyRevealedSecretIndexes((prev) => {
          if (data.secret_index !== null && data.secret_index !== undefined) {
            if (!prev.includes(data.secret_index)) {
              console.log(`✅ Agregando índice ${data.secret_index} a mis secretos revelados`);
              return [...prev, data.secret_index];
            }
          }
          return prev;
        });
      }

      // Actualizar la lista de jugadores para reflejar el cambio
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (String(p.id) === String(data.player_id)) {
            // Actualizar el jugador que reveló el secreto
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

      // Mostrar notificación visual con animación
      setRevealNotification({
        playerName: data.player_name,
        secret: data.secret,
        isAccomplice: isAccomplice,
      });
    };

    // Escuchar evento de asesino revelado
    const handleMurdererRevealed = async (data) => {
      setMurdererRevealed(true);
      setMurdererName(data.player_name);

      // Si el secreto revelado pertenece al jugador actual, actualizar myRevealedSecretIndexes
      if (String(data.player_id) === String(playerId)) {
        setMyRevealedSecretIndexes((prev) => {
          if (data.secret_index !== null && data.secret_index !== undefined) {
            if (!prev.includes(data.secret_index)) {
              console.log(`✅ Agregando índice ${data.secret_index} a mis secretos revelados (asesino)`);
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
      setRevealNotification({
        playerName: data.player_name,
        secret: "You're the Murderer!!",
        isMurderer: true,
      });

      // Esperar 5 segundos para que se vea la animación, luego llamar al endpoint de finalización
      setTimeout(async () => {
        try {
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
          // Silently fail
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

    // Escuchar actualizaciones del draft por WebSocket
    const handleDraftUpdated = (data) => {
      if (data.draft) {
        const normalized = normalizeCards(data.draft);
        setDraftCards(normalized);
      }
    };

    // Escuchar actualizaciones de sets jugados por WebSocket
    const handleSetUpdated = (data) => {
      refreshPlayedSets();
    };

    // Escuchar cuando se roba un set
    const handleSetStolen = (data) => {
      refreshPlayedSets();
    };

    // Escuchar cuando se descartan cartas
    const handleDiscardCards = (data) => {
      // Incrementar discardVersion para que TableCenter recargue las cartas descartadas
      setDiscardVersion((v) => v + 1);
    };

    // Escuchar evento de desgracia social
    const handleSocialDisgrace = (data) => {
      // Actualizar el jugador en playersList INMEDIATAMENTE
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (String(p.id) === String(data.player_id) || p.name === data.player_name) {
            return { ...p, is_in_social_disgrace: true };
          }
          return p;
        });
      });

      // Verificar si el jugador local cayó en desgracia
      const currentPlayer = playersList.find(p => String(p.id) === String(playerId));
      if (currentPlayer && (String(currentPlayer.id) === String(data.player_id) || currentPlayer.name === data.player_name)) {
        setLocalPlayerInDisgrace(true);
      }

      // ESPERAR a que termine la animación de secreto revelado antes de agregar a la cola
      // Duración: secreto normal = 2.5s, así que esperamos 2.6s para dar un pequeño gap
      setTimeout(() => {
        // Agregar a la cola de notificaciones
        setDisgraceQueue(prev => [...prev, {
          playerName: data.player_name,
          type: "social_disgrace",
          message: data.message || `${data.player_name} está en desgracia social`
        }]);
      }, 2600);
    };

    // Escuchar evento de desgracia social permanente (cómplice)
    const handleForeverSocialDisgrace = (data) => {
      console.log("Desgracia social permanente:", data);
      
      // Actualizar el jugador en playersList INMEDIATAMENTE
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (String(p.id) === String(data.player_id) || p.name === data.player_name) {
            return { 
              ...p, 
              is_in_social_disgrace: true,
              forever_disgraced: true 
            };
          }
          return p;
        });
      });

      // Verificar si el jugador local cayó en desgracia permanente
      const currentPlayer = playersList.find(p => String(p.id) === String(playerId));
      if (currentPlayer && (String(currentPlayer.id) === String(data.player_id) || currentPlayer.name === data.player_name)) {
        setLocalPlayerInDisgrace(true);
      }

      // ESPERAR a que termine la animación de secreto de cómplice antes de agregar a la cola
      // Duración del cómplice: 4s, así que esperamos 4.1s para dar un pequeño gap
      setTimeout(() => {
        // Agregar a la cola de notificaciones
        setDisgraceQueue(prev => [...prev, {
          playerName: data.player_name,
          type: "forever_social_disgrace",
          message: data.message || `${data.player_name} permanecerá en desgracia social (Cómplice)`
        }]);
      }, 4100);
    };

    // Escuchar evento cuando se remueve la desgracia social
    const handleRemovedSocialDisgrace = (data) => {
      console.log("✅ Desgracia social removida:", data);
      
      // Verificar si el jugador tiene desgracia permanente
      const targetPlayer = playersList.find(p => 
        String(p.id) === String(data.player_id) || p.name === data.player_name
      );
      
      // Si tiene forever_disgraced, NO hacer nada (no remover ni notificar)
      if (targetPlayer?.forever_disgraced) {
        console.log("⚠️ Jugador tiene desgracia permanente, no se puede remover");
        return;
      }

      // Actualizar el jugador en playersList
      setPlayersList((prevList) => {
        return prevList.map((p) => {
          if (String(p.id) === String(data.player_id) || p.name === data.player_name) {
            return { ...p, is_in_social_disgrace: false };
          }
          return p;
        });
      });

      // Verificar si el jugador local salió de desgracia
      const currentPlayer = playersList.find(p => String(p.id) === String(playerId));
      if (currentPlayer && (String(currentPlayer.id) === String(data.player_id) || currentPlayer.name === data.player_name)) {
        setLocalPlayerInDisgrace(false);
      }

      // Agregar a la cola de notificaciones (sin delay porque no depende de animación de secreto)
      setDisgraceQueue(prev => [...prev, {
        playerName: data.player_name,
        type: "removed",
        message: data.message || `${data.player_name} ya no está en desgracia social`,
        duration: 3000 // Duración personalizada para este tipo
      }]);
    };

    WSService.on("secret_revealed", handleSecretRevealed);
    WSService.on("murderer_revealed", handleMurdererRevealed);
    WSService.on("game_finished", handleGameFinished);
    WSService.on("draft_updated", handleDraftUpdated);
    WSService.on("set_played", handleSetUpdated);
    WSService.on("set_added_to", handleSetUpdated);
    WSService.on("set_added_by_ariadne", handleSetUpdated);
    WSService.on("set_stolen", handleSetStolen);
    WSService.on("discard_cards", handleDiscardCards);
    WSService.on("social_disgrace", handleSocialDisgrace);
    WSService.on("forever_social_disgrace", handleForeverSocialDisgrace);
    WSService.on("removed_social_disgrace", handleRemovedSocialDisgrace);

    // Cleanup
    return () => {
      WSService.off("secret_revealed", handleSecretRevealed);
      WSService.off("murderer_revealed", handleMurdererRevealed);
      WSService.off("game_finished", handleGameFinished);
      WSService.off("draft_updated", handleDraftUpdated);
      WSService.off("set_played", handleSetUpdated);
      WSService.off("set_added_to", handleSetUpdated);
      WSService.off("set_added_by_ariadne", handleSetUpdated);
      WSService.off("set_stolen", handleSetStolen);
      WSService.off("discard_cards", handleDiscardCards);
      WSService.off("social_disgrace", handleSocialDisgrace);
      WSService.off("forever_social_disgrace", handleForeverSocialDisgrace);
      WSService.off("removed_social_disgrace", handleRemovedSocialDisgrace);
    };
  }, [gameId, playerId, refreshPlayedSets, setDraftCards, normalizeCards, playersList]);

  const toggle = (uid) =>
    setSelected((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );

  const needToFull = Math.max(0, HAND_TARGET - myHand.length);
  const disableDraw = finished || localPlayerInDisgrace;
  const disableDiscard = finished || localPlayerInDisgrace;
  const disableEndTurn = !isMyTurn || finished || localPlayerInDisgrace;

  const handleJugarSet = () => {
    const serverIds = selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer)
      .map((c) => String(c.serverId));
    onJugarSet(serverIds);
  };

  const handleConfirmAddCard = async (targetSet, card) => {
    try {
      console.log("Agregando carta", card, "al set", targetSet.id);
      await onAddCardSet({
        setId: targetSet.id,
        cardId: card.t,
      });
      setSetToAddCard(null);
    } catch (err) {
      console.error("Error al agregar carta:", err);
    }
  };

  const [setToAddCard, setSetToAddCard] = useState(null);

  const handleAddCardClick = (targetSet) => {
    setSetToAddCard(targetSet);
  };

  const goToGameList = () => navigate("/listarpartida");
  const [discardVersion, setDiscardVersion] = useState(0);

  // Oponentes calculados a partir de playersList (excluye al jugador actual)
  const opponents = useMemo(() => {
    try {
      return (playersList || [])
        .filter((p) => String(p.id) !== String(playerId))
        .map((p) => {
          // IMPORTANTE: p.secrets ya viene del backend con la información completa
          // de revelación (revealed: true/false), NO sobrescribir con allPlayersSecrets
          return {
            ...p,
            // Solo usar allPlayersSecrets si p.secrets no existe o está vacío
            secrets: (Array.isArray(p.secrets) && p.secrets.length > 0) 
              ? p.secrets 
              : (allPlayersSecrets?.[p.id]?.map(s => ({ type: s, value: s, revealed: false })) || [])
          };
        });
    } catch {
      return [];
    }
  }, [playersList, playerId, allPlayersSecrets]);

  const handleSelectOpponentSecret = (opponentId, index) => {
    setSelectedOpponentSecret((prev) => {
      // toggle si vuelven a hacer click en el mismo
      if (
        prev &&
        String(prev.opponentId) === String(opponentId) &&
        prev.index === index
      ) {
        return null;
      }
      return { opponentId, index };
    });
  };

  // Selección de secreto propio (para revelar cuando el rival te lo pida)
  const [selectedMySecretIndex, setSelectedMySecretIndex] = useState(null);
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
        const baseUrl = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
        const res = await fetch(
          `${baseUrl}/game/${encodeURIComponent(gameId)}/secretos?player_id=${playerId}`,
          {
            headers: { "X-Player-Id": String(playerId) },
          }
        );
        
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.revealed_secret_indexes)) {
            console.log("✅ Cargando índices revelados desde backend:", data.revealed_secret_indexes);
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
    setSelectedMySecretIndex((prev) => (prev === index ? null : index));
  };

  // Modal para revelar mi propio secreto
  const [showConfirmRevealMySecret, setShowConfirmRevealMySecret] =
    useState(false);

  const handleRevealMySecret = () => {
    if (selectedMySecretIndex === null) return;
    setShowConfirmRevealMySecret(true);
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
      "Revelando secreto del rival:",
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
      console.log("Respuesta revelar rival:", resp);

      // Actualización optimista si ya tenemos un array de secretos en el jugador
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
              type: resp?.revealed_secret ?? "revealed",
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
    } catch (err) {
      console.error("Error al revelar secreto del rival:", err);
    }

    setShowConfirmRevealOpponentSecret(false);
    setSelectedOpponentSecret(null);
  };

  // Selección de jugador oponente (para pedirle que revele un secreto)
  const [selectedOpponentId, setSelectedOpponentId] = useState(null);
  const [showConfirmRevealRequest, setShowConfirmRevealRequest] = useState(false);
  // Nuevos estados para las acciones de jugador
  const [showConfirmStealSecret, setShowConfirmStealSecret] = useState(false);
  const [showConfirmPassHandCard, setShowConfirmPassHandCard] = useState(false);

  const handleSelectOpponent = (opponentId) => {
    setSelectedOpponentId((prev) =>
      String(prev) === String(opponentId) ? null : opponentId
    );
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
  };

  //--- para ROBAR SECRETO ---
  const handleStealSecretClick = () => {
    if (!selectedOpponentId) return;
    setShowConfirmStealSecret(true);
  };

  const handleConfirmStealSecret = async () => {
    if (!selectedOpponentId) return;
    
    const opponentName = opponents.find(p => String(p.id) === String(selectedOpponentId))?.name;
    console.log(`Iniciando "Robar Secreto" de ${opponentName} (ID: ${selectedOpponentId})`);

    try {
      //como debe ser el endpoint (por ejemplo)
      //const response = await secretService.stealRandomSecret({
      //   game_id: gameId,
      //   player_id: playerId,
      //   target_id: selectedOpponentId
      // });
      // console.log("Secreto robado:", response.secret);
      alert(`Has robado un secreto de ${opponentName}.`);

    } catch (err) {
      console.error("Error al robar secreto:", err);
    }
    
    setShowConfirmStealSecret(false);
    setSelectedOpponentId(null);
  };

  //---para PASAR UNA CARTA A LOS DEMAS JUGADORES EN UNA DIRECCION ---
  const handlePassHandCardClick = () => {
    if (!selectedOpponentId) return;
    setShowConfirmPassHandCard(true);
  };

  const handleConfirmPassHandCard = async () => {
    if (!selectedOpponentId) return;

    const opponentName = opponents.find(p => String(p.id) === String(selectedOpponentId))?.name;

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

  // Wrap original onDescartar to increment discardVersion after success
  const handleDescartar = async () => {
    const serverIds = selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer)
      .map((c) => String(c.serverId));
    const result = await onDescartar(serverIds);
    // If discard was successful, increment discardVersion
    if (result !== false) setDiscardVersion((v) => v + 1);
  };

  

  return (
    <div className="mesa-page fullscreen">
      <div className="mesa-frame fill">
        <div className="mesa-cloth fill" style={{ position: "relative" }}>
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
                  takeDraftCard={actions.takeDraftCard}
                  draftSelected={state.draftSelected}
                  toggleDraftSelect={actions.toggleDraftSelect}
                />
              </div>
              <div style={{ marginBottom: "10px" }}>
                <PlayerHand
                  hand={myHand}
                  selectedIds={selected}
                  onToggle={toggle}
                  secrets={mySecrets}
                  showOwnSecrets={true}
                  onDescartar={handleDescartar}
                  onJugarSet={handleJugarSet}
                  onReponer={onReponer}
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
                  disableJugarSet={localPlayerInDisgrace}
                  onSecretSelect={handleSelectMySecret}
                  selectedSecretIndex={selectedMySecretIndex}
                  revealedSecretIndexes={myRevealedSecretIndexes}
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
                />
              ))}
            </div>
          )}

          {/* Contenedor de botones flotantes */}
          {(selectedMySecretIndex !== null ||
            selectedOpponentSecret ||
            selectedOpponentId) && (
            <div
              style={{
                position: "absolute",
                bottom: 20,
                left: "50%",
                transform: "translateX(-50%)",
                display: "flex",
                gap: 12,
                zIndex: 1000,
              }}
            >
              {/* Botón: Revelar mi Secreto */}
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
                  Revelar mi Secreto
                </button>
              )}

              {/* Botón: Revelar Secreto de Rival */}
              {selectedOpponentSecret && (
                <button
                  onClick={handleRevealOpponentSecret}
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
                  Revelar Secreto de{" "}
                  {opponents.find(
                    (p) =>
                      String(p.id) ===
                      String(selectedOpponentSecret?.opponentId)
                  )?.name ?? "Rival"}
                </button>
              )}

              {selectedOpponentId && (
                <>
                  {/* Acción 1: Pedir Revelar Secreto */}
                  <button
                    onClick={handleRequestReveal}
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
                      e.currentTarget.style.boxShadow = "0 6px 16px rgba(30, 136, 229, 0.6)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = "translateY(0)";
                      e.currentTarget.style.boxShadow = "0 4px 12px rgba(30, 136, 229, 0.4)";
                    }}
                  >
                    Pedir Revelar Secreto
                  </button>

                  {/* Acción 2: Robar Secreto */}
                  <button
                    onClick={handleStealSecretClick}
                    style={{
                      padding: "10px 18px",
                      background: "linear-gradient(135deg, #e53935, #c62828)", // Rojo
                      color: "white",
                      border: "2px solid rgba(229, 57, 53, 0.5)",
                      borderRadius: "10px",
                      cursor: "pointer",
                      fontSize: "14px",
                      fontWeight: 600,
                      boxShadow: "0 4px 12px rgba(229, 57, 53, 0.4)",
                      transition: "all 0.2s",
                      whiteSpace: "nowrap",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = "translateY(-2px)";
                      e.currentTarget.style.boxShadow = "0 6px 16px rgba(229, 57, 53, 0.6)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = "translateY(0)";
                      e.currentTarget.style.boxShadow = "0 4px 12px rgba(229, 57, 53, 0.4)";
                    }}
                  >
                    Robar Secreto
                  </button>

                  {/* Acción 3: Robar Carta de Mano (NUEVO) */}
                  <button
                    onClick={handlePassHandCardClick}
                    style={{
                      padding: "10px 18px",
                      background: "linear-gradient(135deg, #f9a825, #f57f17)", // Naranja/Amarillo
                      color: "white",
                      border: "2px solid rgba(249, 168, 37, 0.5)",
                      borderRadius: "10px",
                      cursor: "pointer",
                      fontSize: "14px",
                      fontWeight: 600,
                      boxShadow: "0 4px 12px rgba(249, 168, 37, 0.4)",
                      transition: "all 0.2s",
                      whiteSpace: "nowrap",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = "translateY(-2px)";
                      e.currentTarget.style.boxShadow = "0 6px 16px rgba(249, 168, 37, 0.6)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = "translateY(0)";
                      e.currentTarget.style.boxShadow = "0 4px 12px rgba(249, 168, 37, 0.4)";
                    }}
                  >
                    pasar una carta
                  </button>
                </>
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
                  onAddCard={actions.onAddCardSet}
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
                    }}
                  >
                    <h3>Seleccioná una carta para agregar al set</h3>
                    <div
                      style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}
                    >
                      {myHand.map((card) => (
                        <button
                          key={card.id}
                          onClick={() =>
                            handleConfirmAddCard(setToAddCard, card)
                          }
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
                      ))}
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

          {/*Modal del gestor de secretos */}
          {showSecretsManager && (
            <SecretsManager
              gameId={gameId}
              playerId={playerId}
              onClose={() => setShowSecretsManager(false)}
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

          {/* Modal de confirmación: Robar Secreto */}
          {showConfirmStealSecret && (
            <div
              onClick={() => setShowConfirmStealSecret(false)}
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
                  border: "2px solid #c62828",
                  maxWidth: "500px",
                  textAlign: "center",
                  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.5)",
                }}
              >
                <h3 style={{ margin: "0 0 16px 0", color: "#f0eade", fontSize: "1.5rem" }}>
                  ¿Robar Secreto?
                </h3>
                <p style={{ margin: "0 0 24px 0", lineHeight: 1.5, fontSize: "1.1rem" }}>
                  ¿Estás seguro de que quieres robar un secreto de{" "}
                  <strong>
                    {opponents.find((p) => String(p.id) === String(selectedOpponentId))?.name ?? "este jugador"}
                  </strong>
                  ?
                </p>
                <div style={{ display: "flex", gap: 16, justifyContent: "center" }}>
                  <button
                    onClick={handleConfirmStealSecret}
                    style={{
                      padding: "12px 24px",
                      background: "#c62828",
                      color: "white",
                      border: "none",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: 600,
                      fontSize: "1rem",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#b71c1c")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "#c62828")}
                  >
                    Sí, robar secreto
                  </button>
                  <button
                    onClick={() => setShowConfirmStealSecret(false)}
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
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#5a6268")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "#6c757d")}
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
                <h3 style={{ margin: "0 0 16px 0", color: "#f0eade", fontSize: "1.5rem" }}>
                  ¿Robar Carta de Mano?
                </h3>
                <p style={{ margin: "0 0 24px 0", lineHeight: 1.5, fontSize: "1.1rem" }}>
                  ¿Estás seguro de que quieres pasar una carta a la mano de{" "}
                  <strong>
                    {opponents.find((p) => String(p.id) === String(selectedOpponentId))?.name ?? "este jugador"}
                  </strong>
                  ?
                </p>
                <div style={{ display: "flex", gap: 16, justifyContent: "center" }}>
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
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#e65100")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "#f57f17")}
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
                    onMouseEnter={(e) => (e.currentTarget.style.background = "#5a6268")}
                    onMouseLeave={(e) => (e.currentTarget.style.background = "#6c757d")}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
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
          onComplete={() => setRevealNotification(null)}
        />
      )}

      {/* Notificación de desgracia social */}
      {socialDisgraceNotification && (
        <div
          style={{
            position: "fixed",
            top: "20%",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 200,
            animation: "slideDown 0.5s ease-out",
          }}
        >
          <div
            style={{
              background: socialDisgraceNotification.type === "forever_social_disgrace"
                ? "linear-gradient(135deg, #8b0000, #4a0000)"
                : socialDisgraceNotification.type === "removed"
                ? "linear-gradient(135deg, #2e7d32, #1b5e20)"
                : "linear-gradient(135deg, #ff4444, #cc0000)",
              color: "white",
              padding: "24px 32px",
              borderRadius: "12px",
              border: `3px solid ${
                socialDisgraceNotification.type === "forever_social_disgrace"
                  ? "#ff6666"
                  : socialDisgraceNotification.type === "removed"
                  ? "#4caf50"
                  : "#ff8888"
              }`,
              boxShadow: "0 8px 24px rgba(0, 0, 0, 0.6)",
              textAlign: "center",
              minWidth: "400px",
            }}
          >
            <div style={{ fontSize: "48px", marginBottom: "12px" }}>
              {socialDisgraceNotification.type === "forever_social_disgrace"
                ? "💀"
                : socialDisgraceNotification.type === "removed"
                ? "✨"
                : "🔥"}
            </div>
            <h3
              style={{
                margin: "0 0 8px 0",
                fontSize: "1.5rem",
                fontWeight: 700,
              }}
            >
              {socialDisgraceNotification.type === "forever_social_disgrace"
                ? "¡Desgracia Social Permanente!"
                : socialDisgraceNotification.type === "removed"
                ? "¡Desgracia Social Removida!"
                : "¡Desgracia Social!"}
            </h3>
            <p
              style={{
                margin: 0,
                fontSize: "1.1rem",
                lineHeight: 1.4,
              }}
            >
              {socialDisgraceNotification.message}
            </p>
            {localPlayerInDisgrace && socialDisgraceNotification.type !== "removed" && (
              <p
                style={{
                  margin: "12px 0 0 0",
                  fontSize: "0.95rem",
                  fontStyle: "italic",
                  opacity: 0.9,
                }}
              >
                No podrás realizar acciones hasta ocultar un secreto
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
