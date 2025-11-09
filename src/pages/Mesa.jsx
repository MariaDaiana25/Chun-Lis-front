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
import DiscardModal from "../components/mesa/DiscardModal.jsx";
import OneMoreSecretModal from "../components/mesa/OneMoreSecretModal.jsx";
import PlayerSelectionModal from "../components/mesa/PlayerSelectionModal.jsx";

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
    refreshPlayedSets,
    setDraftCards,
    loadAllPlayersSecrets,
    loadSecrets,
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
      // Si el secreto revelado pertenece al jugador actual, actualizar myRevealedSecretIndexes
      if (String(data.player_id) === String(playerId)) {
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

    const handleLoadSecrets = (data) => {
      loadSecrets();
    };

    // Handlers para desgracia social
    const handleSocialDisgrace = (data) => {
      console.log("🥲 Jugador en desgracia social:", data);
      if (data?.player_name) {
        // Si es el jugador actual
        const currentPlayer = playersList.find((p) => p.id === playerId);
        if (currentPlayer?.name === data.player_name) {
          setInSocialDisgrace(true);
        }
        // Recargar jugadores para actualizar UI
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

      // El efecto viene en data.effect
      const effect = data.effect || data.effect_applied || {};
      const targetPlayerId = effect.target_player_id;
      const sourcePlayerId = effect.source_player_id;

      console.log("🔍 Jugador actual:", playerId);
      console.log("📍 Target player:", targetPlayerId);
      console.log("📍 Source player:", sourcePlayerId);

      const isTargetPlayer = Number(targetPlayerId) === Number(playerId);
      const isSourcePlayer = Number(sourcePlayerId) === Number(playerId);

      // Forzar múltiples recargas en paralelo para velocidad
      const reloadPromises = [];

      // TODOS los jugadores deben recargar la lista de jugadores (contadores)
      reloadPromises.push(loadPlayers());

      // Si eres el jugador involucrado (origen o destino), recargar tus secretos inmediatamente
      if (isTargetPlayer || isSourcePlayer) {
        console.log(
          isTargetPlayer
            ? "🎯 Eres el jugador destino - recargando secretos"
            : "📤 Eres el jugador origen - recargando secretos"
        );
        reloadPromises.push(actions.loadSecrets());
      }

      // Recargar secretos de todos los jugadores para los modales
      if (playersList && playersList.length > 0) {
        reloadPromises.push(loadAllPlayersSecrets(playersList, true));
      }

      // Ejecutar todas las recargas en paralelo para máxima velocidad
      await Promise.all(reloadPromises);
      console.log("✅ Actualización completa de secretos");
    };

    const handleEventPlayed = async (data) => {
      console.log("🎴 Evento jugado:", data);

      // Si es "And then there was one more...", recargar secretos
      if (data.event_card_name === "And then there was one more...") {
        await handleSecretMoved(data);
      }

      // Aquí se pueden agregar handlers para otros eventos específicos si es necesario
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
    WSService.on("player_update", handleLoadSecrets);
    WSService.on("social_disgrace", handleSocialDisgrace);
    WSService.on("removed_social_disgrace", handleRemovedSocialDisgrace);
    WSService.on("event_played", handleEventPlayed);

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
      WSService.off("player_update", handleLoadSecrets);
      WSService.off("social_disgrace", handleSocialDisgrace);
      WSService.off("removed_social_disgrace", handleRemovedSocialDisgrace);
      WSService.off("event_played", handleEventPlayed);
    };
  }, [gameId, playerId, refreshPlayedSets, setDraftCards, normalizeCards]);

  /* const toggle = (uid) =>
    setSelected((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    ); */

  const needToFull = Math.max(0, HAND_TARGET - myHand.length);

  // En desgracia social: solo puede robar 1 vez, descartar 1 vez y finalizar turno
  const disableDraw =
    finished || (inSocialDisgrace && socialDisgraceDrawCount >= 1);
  const disableDiscard =
    finished || (inSocialDisgrace && socialDisgraceDiscardCount >= 1);
  const disableEndTurn = !isMyTurn || finished; // Puede finalizar turno incluso en desgracia social
  const disablePlaySet = inSocialDisgrace;
  const disablePlayEvent = inSocialDisgrace;

  const esJugableSet = (cards) => {
    if (!cards || cards.length === 0) return false;
    // Un set solo puede tener cartas de detective o lugar
    return cards.every(
      (card) => card.type === "DETECTIVE" || card.type === "PLACE"
    );
  };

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
    console.log(
      `Iniciando robo del secreto REVELADO: "${type}" (índice: ${index}) de ${opponentName}`
    );

    try {
      const res = await secretService.steal({
        game_id: String(gameId),
        secret_index: Number(index),
        destination_player: Number(opponentId),
        origin_player: Number(playerId),
      });
      console.log("Respuesta del robo de secreto:", res);
    } catch (err) {
      console.error("Error al robar secreto:", err);
    }

    setShowConfirmStealSecret(false);
    setSelectedOpponentSecret(null);
    loadSecrets();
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
*/
  const handleStealRevealedSecretClick = () => {
    if (!selectedOpponentSecretData || !selectedOpponentSecretData.isRevealed)
      return;
    setShowConfirmStealRevealedSecret(true);
  }; 

  // Handlers para "And then there was one more..."
  const handleSecretSelected = (secret) => {
    setSelectedSecretForOneMore(secret);
    setShowOneMoreSecretModal(false);
    setShowPlayerSelectionModal(true);
  };

  const handlePlayerSelected = async (player) => {
    if (!selectedSecretForOneMore || !player) return;

    try {
      await actions.handleOneMoreSecret(
        selectedSecretForOneMore.secretCard,
        player.id
      );
      // Cerrar modales y limpiar estados
      setShowPlayerSelectionModal(false);
      setSelectedSecretForOneMore(null);
      setOneMoreSecretsData(null);
    } catch (err) {
      console.error("Error al aplicar 'And then there was one more':", err);
      alert("Error al aplicar el efecto de la carta");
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
                  disableJugarSet={disablePlaySet}
                  onSecretSelect={handleSelectMySecret}
                  selectedSecretIndex={selectedMySecretIndex}
                  revealedSecretIndexes={myRevealedSecretIndexes}
                  onJugarEvent={() => onJugarEvent(null)}
                  disableJugarEvent={
                    state.disableJugarEvent || inSocialDisgrace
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
              {/* 2. Mapeamos tu variable 'opponents' LOCAL */}
              {opponents.map((p, idx) => {
                
                // 3. Comprobamos la selección usando el ESTADO DEL HOOK
                const isSelected = state.selectedOpponentId === p.id;

                return (
                  <div
                    key={p.id ?? idx}
                    // 4. El 'onClick' llama a la ACCIÓN DEL HOOK
                    onClick={() => {
                      if (isSelected) {
                        actions.setSelectedOpponentId(null); // Deseleccionar
                      } else {
                        actions.setSelectedOpponentId(p.id); // Seleccionar
                      }
                    }}
                    style={{
                      cursor: "pointer",
                      // 5. El resaltado usa el ESTADO DEL HOOK
                      border: isSelected
                        ? "3px solid #00FFFF" // Resaltado cian
                        : "3px solid transparent",
                      borderRadius: "10px",
                      transition: "border 0.2s",
                    }}
                  >
                    <OpponentHud
                      player={p}
                      rot={0}
                      // Asumo que 'currentPlayerName' viene de 'state'
                      isTurn={p.name === state.currentPlayerName} 
                      
                      // Tus props de secretos están bien
                      onSecretSelect={handleSelectOpponentSecret}
                      selectedSecret={selectedOpponentSecret}
                      
                      // ¡YA NO necesitas 'onPlayerSelect' ni 'selectedPlayerId'!
                      // El 'div' exterior se encarga de todo.
                      
                      // Asumo que esto viene de 'state'
                      murdererInfo={state.murdererInfo}
                      accompliceInfo={state.accompliceInfo}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Contenedor de botones flotantes */}
          {(selectedMySecretIndex !== null ||
            selectedOpponentSecretData || // Usamos la nueva variable
            selectedOpponentId) && (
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
                  Revelar mi Secreto
                </button>
              )}

              {/* Botón: Revelar Secreto de Rival (SI NO está revelado) */}
              {selectedOpponentSecretData &&
                !selectedOpponentSecretData.isRevealed && (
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
    </div>
  );
}
