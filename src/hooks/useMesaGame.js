<<<<<<< Updated upstream
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
// Estado para forzar actualización de la pila de descarte
// (debe ir dentro del hook, no aquí)
import { handService, cardService, gameService } from "../services/apiService.js";
import API_CONFIG from "../config/api.js";

const HAND_TARGET = 6;
const POLL_MS = 2500;
const AUTO_FILL_ON_ENTER = true;

export function useMesaGame({ gameId, playerId }) {
  // Estado para forzar actualización de la pila de descarte
  const [discardVersion, setDiscardVersion] = useState(0);
  // --- Estado principal ---
  const [myHand, setMyHand] = useState([]);
  const [selected, setSelected] = useState([]);
  const [remainingDeck, setRemainingDeck] = useState(null);
  const [finished, setFinished] = useState(false);
  const [winner, setWinner] = useState(null);
  const [mySecrets, setMySecrets] = useState([]);
  
  // Estados para rastrear al asesino y cómplice
  const [murdererInfo, setMurdererInfo] = useState(null); // { playerId, playerName }
  const [accompliceInfo, setAccompliceInfo] = useState(null); // { playerId, playerName }
  const [myRole, setMyRole] = useState(null); // "murderer", "accomplice", o null
  const [allPlayersSecrets, setAllPlayersSecrets] = useState({}); // { playerId: { secrets: [], revealedIndexes: [] } }

  const [currentPlayerId, setCurrentPlayerId] = useState(null);
  const [currentPlayerName, setCurrentPlayerName] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [draftCards, setDraftCards] = useState([]);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState(null);
  const [draftSelected, setDraftSelected] = useState([]);

  const [mesaSets, setMesaSets] = useState([]);
  const [showTurnEnded, setShowTurnEnded] = useState(false);

  // Sets jugados
  const [playedSets, setPlayedSets] = useState([]);
  const [playedSetsGrouped, setPlayedSetsGrouped] = useState([]);
  const [playedSetsLoading, setPlayedSetsLoading] = useState(false);
  const [playedSetsError, setPlayedSetsError] = useState(null);

  const draftPollingBusyRef = useRef(false);

  const [selectedOpponentId, setSelectedOpponentId] = useState(null);
  const [opponents, setOpponents] = useState([]);

  //Estado para Jugar Evento
  const [eventToPlay, setEventToPlay] = useState(null);

  const toggleDraftSelect = useCallback((key) => {
    // normalize to numeric index when possible
    try {
      console.debug('toggleDraftSelect called with', key);
    } catch (e) {}
    setDraftSelected((prev) => {
      const isNumber = typeof key === 'number' || (!Number.isNaN(Number(key)) && String(key).trim() !== '');
      const idx = isNumber ? Number(key) : key;
      const existsIndex = prev.findIndex((v) => v === idx || v === String(idx));
      if (existsIndex >= 0) {
        return prev.filter((v) => !(v === idx || v === String(idx)));
      }
      return [...prev, idx];
    });
  }, []);

  const toggleSelected = useCallback((cardId) => {
    setSelected((prev) => {
      if (prev.includes(cardId)) {
        return prev.filter((id) => id !== cardId);
      }
      return [...prev, cardId];
    });
  }, []);

  const isMyTurn =
    currentPlayerId != null &&
    playerId != null &&
    String(currentPlayerId) === String(playerId);

  const selectedCard = (Array.isArray(selected) && selected.length === 1)
    ? myHand.find(c => c.id === selected[0])
    : null;



  // --- Utilidades HTTP ---
  async function api(path, { method = "GET", body, playerId } = {}) {
    const headers = { "X-Player-Id": String(playerId ?? "") };
    if (method !== "GET") headers["Content-Type"] = "application/json";
    const res = await fetch(`${API_CONFIG.BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const err = new Error(data?.detail || `${res.status} ${res.statusText}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function normalizeCards(raw) {
    const arr = Array.isArray(raw) ? raw : [];
    return arr.map((c, i) => {
      const serverId =
        typeof c === "string"
          ? String(c).trim()
          : String(c.id ?? c.uid ?? c.codigo ?? `c_${i}`).trim();
      const label =
        typeof c === "string"
          ? String(c).trim()
          : String(c.t ?? c.name ?? c.label ?? c.codigo ?? `C${i + 1}`).trim();
      return { id: `${serverId}::${i}`, serverId, t: label, fromServer: true };
    });
  }

  // ===============================
  // 🔐 Secrets
  // ===============================
  const loadSecrets = useCallback(async () => {
    if (!gameId || Number.isNaN(Number(playerId))) return;
    try {
      const url = `/game/${encodeURIComponent(gameId)}/secretos?player_id=${playerId}`;
      const data = await api(url, { method: "GET", playerId });
      const arr = Array.isArray(data?.secrets) ? data.secrets : Array.isArray(data) ? data : [];
      setMySecrets(arr);
      
      // Identificar el rol del jugador actual
      const hasMurderer = arr.some(s => s === "You're the Murderer!!");
      const hasAccomplice = arr.some(s => s === "You're the Accomplice!" || s === "You're the Accomplice!!");
      
      if (hasMurderer) {
        setMyRole("murderer");
      } else if (hasAccomplice) {
        setMyRole("accomplice");
      } else {
        setMyRole(null);
      }
    } catch {
      setMySecrets(["S1", "S2", "S3"]); // fallback visual
    }
  }, [gameId, playerId]);

  // Función para cargar los secretos de todos los jugadores
  // Acepta una lista de jugadores como parámetro
  const loadingSecretsRef = useRef(false);
  const loadedSecretsRef = useRef(false);

  const loadAllPlayersSecrets = useCallback(async (players, force = false) => {
    if (!gameId || !players || !Array.isArray(players) || players.length === 0) return;
    
    // Evitar cargas duplicadas (a menos que sea forzado)
    if (!force && (loadingSecretsRef.current || loadedSecretsRef.current)) {
      console.log("⏭️ Saltando carga de secretos (ya cargado o en proceso)");
      return;
    }

    if (force) {
      console.log("🔄 Forzando recarga de secretos...");
      loadedSecretsRef.current = false;
    }
    
    loadingSecretsRef.current = true;
    console.log("🔄 Cargando secretos de", players.length, "jugadores...");
    
    try {
      // Usar el endpoint /players que devuelve información completa incluyendo estado de revelación
      const url = `/player/game/${encodeURIComponent(gameId)}/players`;
      const playersData = await api(url, { playerId });
      
      console.log("📊 Datos crudos del endpoint /players:", playersData);
      
      const secretsMap = {};
      
      // Procesar los datos de cada jugador
      for (const playerData of playersData) {
        const playerIdKey = playerData.id;
        
        console.log(`🔍 Procesando jugador ${playerIdKey} (${playerData.name}):`, playerData.secrets);
        
        // Extraer secretos y índices revelados
        const secrets = (playerData.secrets || []).map(s => s.type || s.value || s);
        const revealedIndexes = (playerData.secrets || [])
          .map((s, idx) => {
            const isRevealed = s.revealed || s.is_revealed;
            console.log(`  Secreto[${idx}]: ${s.type || s.value || s}, revealed=${isRevealed}`);
            return isRevealed ? idx : -1;
          })
          .filter(idx => idx !== -1);
        
        secretsMap[playerIdKey] = {
          secrets,
          revealedIndexes
        };
        
        console.log(`✅ Jugador ${playerIdKey}: ${revealedIndexes.length} secretos revelados en índices:`, revealedIndexes);
        
        // Identificar al asesino y al cómplice
        if (secrets.includes("You're the Murderer!!")) {
          setMurdererInfo({ playerId: playerIdKey, playerName: playerData.name });
        }
        if (secrets.includes("You're the Accomplice!") || secrets.includes("You're the Accomplice!!")) {
          setAccompliceInfo({ playerId: playerIdKey, playerName: playerData.name });
        }
      }
      
      setAllPlayersSecrets(secretsMap);
      loadedSecretsRef.current = true;
      console.log("✅ Secretos cargados correctamente con índices revelados:", secretsMap);
    } catch (error) {
      console.error("Error cargando secretos de todos los jugadores:", error);
    } finally {
      loadingSecretsRef.current = false;
    }
  }, [gameId, playerId]);

  // ===============================
  // ⚙️ Lógica de cartas / turnos
  // ===============================
  const finishGameSafe = useCallback(async () => {
    try {
      const res = await api(`/game/${encodeURIComponent(gameId)}/finish-game`, {
        method: "POST",
        playerId,
      });
      setWinner(res?.winner || null);
    } catch {
      /* noop */
    }
  }, [gameId, playerId]);

  const setDeckRemainingLS = useCallback(
    (id, remaining) => {
      setRemainingDeck(remaining);
      localStorage.setItem(`deck_remaining_${id}`, String(remaining));
      window.dispatchEvent(new CustomEvent("deck:update", { detail: { gameId: id, remaining } }));
      if (typeof remaining === "number" && remaining <= 0) {
        setFinished(true);
        finishGameSafe().catch(() => {});
      }
    },
    [finishGameSafe]
  );

  function clearDeckRemainingLS(id) {
    setRemainingDeck(null);
    setFinished(false);
    setWinner(null);
    localStorage.removeItem(`deck_remaining_${id}`);
  }

  const ensureGameStarted = useCallback(async () => {
    if (!gameId) return;
    const flagKey = `game_started_${gameId}`;
    if (localStorage.getItem(flagKey) === "true") return;
    try {
      await gameService.start({ game_id: String(gameId), host_id: Number(playerId) });
      localStorage.setItem(flagKey, "true");
    } catch (err) {
      const msg = (err?.message || "").toLowerCase();
      if (msg.includes("ya ha") || msg.includes("started")) {
        localStorage.setItem(flagKey, "true");
      }
    }
  }, [gameId, playerId]);

  const refreshTurnInfo = useCallback(async () => {
    if (!gameId) return;
    try {
      const info = await api(`/game/${encodeURIComponent(gameId)}/turns`, { playerId });
      setCurrentPlayerId(info.current_player_id);
      setCurrentPlayerName(info.current_player_name);

      // Obtener la información completa de los jugadores desde /player/game/${gameId}/players
      console.log("🔍 Cargando jugadores desde /player/game/${gameId}/players...");
      const playersData = await api(`/player/game/${encodeURIComponent(gameId)}/players`, { playerId });
      console.log("✅ Jugadores cargados:", playersData);
      console.log("🆔 Mi playerId:", playerId, "tipo:", typeof playerId);
      
      if (playersData && Array.isArray(playersData)) {
        console.log("📋 Todos los jugadores:");
        playersData.forEach(p => {
          console.log(`  - ID: ${p.id} (tipo: ${typeof p.id}), Nombre: ${p.name}, ¿Es mi ID?: ${String(p.id) === String(playerId)}`);
        });
        
        const otherPlayers = playersData.filter(
          (p) => String(p.id) !== String(playerId)
        );
        console.log("👥 Opponents filtrados:", otherPlayers);
        setOpponents(otherPlayers);
      }
    } catch (err) {
      console.error("❌ Error en refreshTurnInfo:", err);
    }
  }, [gameId, playerId]);

  const refreshDecksCount = useCallback(async () => {
    if (!gameId) return;
    try {
      const d = await api(`/game/${encodeURIComponent(gameId)}/decks`, { playerId });
      setDeckRemainingLS(gameId, d.regular_deck_count);
    } catch {
      /* noop */
    }
  }, [gameId, playerId, setDeckRemainingLS]);

  const loadCards = useCallback(async (clearSelection = false) => {
    if (!gameId) return 0;
    setLoading(true);
    setError("");
    try {
      const data = await handService.get(Number(playerId), String(gameId));
      const normalized = normalizeCards(data?.cards).slice(0, HAND_TARGET);
      setMyHand(normalized);
      // Solo limpiar selección si se solicita explícitamente
      if (clearSelection) {
        setSelected([]);
      }
      return normalized.length;
    } catch (e) {
      setError(e?.message || String(e));
      return 0;
    } finally {
      setLoading(false);
    }
  }, [gameId, playerId]);

  const autoReponer = useCallback(
    async (startingLen = 0) => {
      if (!gameId || finished) return;
      let safety = 20;
      let len = startingLen;
      while (safety-- > 0 && len < HAND_TARGET && !finished) {
        try {
          await ensureGameStarted();
        } catch {
          /* noop */
        }
        const res = await cardService.drawFromDeck({ gameId, playerId });
        const normalized = normalizeCards(res?.player_hand).slice(0, HAND_TARGET);
        setMyHand(normalized);
        len = normalized.length;
        if (typeof res?.remaining_deck === "number") setDeckRemainingLS(gameId, res.remaining_deck);
        if (len >= HAND_TARGET) break;
      }
    },
    [gameId, playerId, finished, ensureGameStarted, setDeckRemainingLS]
  );

  const loadDraftCards = useCallback(async () => {
    if (!gameId || Number.isNaN(Number(playerId)) || finished) return;
    setDraftLoading(true);
    setDraftError(null);

    try {
      const url = `/game/get-deck-top?game_id=${encodeURIComponent(gameId)}&player_id=${playerId}`;
      const data = await api(url, { method: "GET", playerId });
      if (Array.isArray(data?.top_cards) && data.top_cards.length > 0) {
        setDraftCards(normalizeCards(data.top_cards));
      } else {
        setDraftError("No se recibieron cartas del draft (top_cards vacío).");
        setDraftCards([]);
      }
    } catch {
      setDraftError("No se pudieron cargar las cartas del draft.");
      setDraftCards([]);
    } finally {
      setDraftLoading(false);
    }
  }, [gameId, playerId, finished]);

  async function onReponer() {
    if (finished) return setError("Partida finalizada.");
    try {
      await ensureGameStarted();
      const res = await cardService.drawFromDeck({ gameId, playerId });
      setMyHand(normalizeCards(res?.player_hand).slice(0, HAND_TARGET));
      if (typeof res?.remaining_deck === "number") setDeckRemainingLS(gameId, res.remaining_deck);
      await refreshTurnInfo();
      await refreshDecksCount();
    } catch (e) {
      setError(e?.message || String(e));
    }
  }

  // ===============================
  // 🃏 Tomar carta del draft
  // ===============================
  async function takeDraftCard(draftIndex) {
    if (finished) return setDraftError('Partida finalizada.');
    if (!isMyTurn) return setDraftError('No es tu turno para tomar del draft.');
    if (myHand.length >= HAND_TARGET) return setDraftError('No puedes tomar una carta del draft porque tu mano ya tiene 6 cartas');

    // Validate index
    if (!Number.isFinite(draftIndex) || draftIndex < 0 || draftIndex >= (draftCards?.length || 0)) {
      return setDraftError('Índice de carta de draft inválido');
    }

    // Optimistic update: remove from draft and append to hand locally
    const prevDraft = draftCards.slice();
    const prevHand = myHand.slice();
    const optimisticCard = { ...(draftCards[draftIndex] || {}), fromServer: false };

    const newDraft = prevDraft.filter((_, i) => i !== draftIndex);
    setDraftCards(newDraft);
    setMyHand((prev) => {
      const appended = [...(prev || []), optimisticCard].slice(0, HAND_TARGET);
      return appended;
    });

    setDraftLoading(true);
    setDraftError(null);
    // helper: retry wrapper for transient errors
    async function callWithRetries(attempts = 3, delayMs = 300) {
      let lastErr = null;
      for (let i = 0; i < attempts; i++) {
        try {
          console.debug('takeDraftCard: calling API attempt', i + 1, { gameId, playerId, draftIndex });
          const resp = await cardService.takeFromDraft({ gameId, playerId, draftIndex });
          console.debug('takeDraftCard: API response', resp);
          return resp;
        } catch (err) {
          lastErr = err;
          const status = err?.status || (err?.data && err.data.status) || null;
          // If 404 or 400, don't retry
          if (status === 404 || status === 400 || String(err?.message || '').toLowerCase().includes('not found')) {
            throw err;
          }
          // transient: wait and retry
          const wait = delayMs * Math.pow(2, i);
          console.warn('takeDraftCard: transient error, retrying after', wait, 'ms', err);
          // small sleep
          await new Promise((r) => setTimeout(r, wait));
        }
      }
      throw lastErr;
    }

    try {
      const res = await callWithRetries(3, 300);

      // On success, reconcile authoritative server response if present
      if (Array.isArray(res?.player_hand)) {
        setMyHand(normalizeCards(res.player_hand).slice(0, HAND_TARGET));
      } else if (res?.taken_card) {
        // server returned the concrete taken card; replace the optimistic one if ids differ
        setMyHand((prev) => {
          const rest = (prev || []).slice(0, HAND_TARGET).filter((c) => c !== optimisticCard);
          const appended = normalizeCards([res.taken_card]);
          return [...rest, ...appended].slice(0, HAND_TARGET);
        });
      } else {
        // No authoritative hand: keep optimistic but refresh as safety
        await loadCards().catch(() => {});
      }

      const draftArr = Array.isArray(res?.draft)
        ? res.draft
        : Array.isArray(res?.draft_cards)
        ? res.draft_cards
        : Array.isArray(res?.top_cards)
        ? res.top_cards
        : null;

      if (Array.isArray(draftArr)) {
        setDraftCards(normalizeCards(draftArr));
      } else {
        // If backend repopulates draft, load authoritative state
        await loadDraftCards().catch(() => {});
      }

      if (typeof res?.remaining_deck === 'number') setDeckRemainingLS(gameId, res.remaining_deck);

      // change phase on server; refresh local turn info
      await refreshTurnInfo();
      await refreshDecksCount();

      return res;
    } catch (err) {
      console.error('Error al tomar carta del draft (optimistic):', err);
      const status = err?.status || (err?.data && err.data.status) || null;
      // If server responds 404 (endpoint missing) do NOT revert optimistic UI — keep local change and warn user
      if (status === 404 || String(err?.message || '').toLowerCase().includes('not found')) {
        setDraftError('Advertencia: servidor no persistió la acción (404). Se aplicó localmente, se intentará sincronizar en segundo plano.');
        // schedule a background reconciliation attempt (don't block UI)
        setTimeout(async () => {
          try {
            await loadCards();
            await loadDraftCards();
            await refreshDecksCount();
          } catch (e) {
            console.warn('Background resync failed', e);
          }
        }, 2000);
        return err;
      }

      // For other errors, revert optimistic changes and try a sync
      setDraftCards(prevDraft);
      setMyHand(prevHand);
      setDraftError(err?.message || 'Error al tomar carta del draft');
      try {
        await loadCards();
        await loadDraftCards();
        await refreshDecksCount();
      } catch (e) {
        // ignore
      }
      throw err;
    } finally {
      setDraftLoading(false);
    }
  }

  async function onDescartar(serverIds) {
    if (finished) return setError("Partida finalizada.");
    if (!isMyTurn) return setError("No es tu turno para descartar cartas.");

    let ids = serverIds;
    if (!ids || !ids.length) {
      ids = selected
        .map((uid) => myHand.find((c) => c.id === uid))
        .filter((c) => c?.fromServer)
        .map((c) => String(c.serverId));
    }
    if (!ids?.length) return setError("Seleccioná al menos una carta válida.");

    setLoading(true);
    setError("");
    try {
      await ensureGameStarted();
      await handService.discard({ gameId, playerId, card_ids: ids });
      await loadCards(true); // Limpiar selección después de descartar
      await refreshDecksCount();
      await refreshTurnInfo();
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  async function onJugarSet(selectedCards) {
    if (!selectedCards?.length) {
      setError("Seleccioná al menos una carta para jugar el set.");
      return;
    }

    try {
      const response = await gameService.playSet({
        game_id: gameId,
        player_id: playerId,
        card_ids: selectedCards,
      });

      console.log("✅ Set jugado correctamente:", response);
      await loadCards(true); // Limpiar selección después de jugar set
      await refreshTurnInfo();
      await refreshDecksCount();

      setMesaSets((prev) => [
        ...prev,
        {
          playerId,
          playerName: currentPlayerName,
          cards: normalizeCards(selectedCards),
        },
      ]);

      await refreshPlayedSets();
    } catch (err) {
      console.error("❌ Error al jugar set:", err);
      setError(err?.message || "Error al jugar set.");
    }
  }

  async function onStealSet(targetPlayerId, setIndex) {
    if (finished) return setError("Partida finalizada.");
    if (!isMyTurn) return setError("No es tu turno para robar sets.");

    setLoading(true);
    setError("");
    try {
      const response = await gameService.stealSet({
        game_id: gameId,
        player_id: playerId,
        target_player_id: targetPlayerId,
        set_index: setIndex,
      });

      console.log("✅ Set robado correctamente:", response);

      await showPlaySetModal(); // no necesitamos su valor en este flujo

      if (response.played_sets) {
        setPlayedSets(response.played_sets);
        setPlayedSetsGrouped(groupByPlayer(response.played_sets));
      }
      if (response.player_hand) {
        setMyHand(normalizeCards(response.player_hand).slice(0, HAND_TARGET));
      }

      await refreshTurnInfo();
      await refreshDecksCount();

      return response;
    } catch (err) {
      console.error("❌ Error al robar set:", err);
      setError(err?.message || "Error al robar set.");
      throw err;
    } finally {
      setLoading(false);
    }
  }

function showCardPickerModal(hand = []) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.style.cssText = `
      position: fixed; inset: 0; width: 100%; height: 100%;
      background: rgba(0,0,0,0.8); display: flex; align-items: center;
      justify-content: center; z-index: 10001;
    `;

    const modal = document.createElement("div");
    modal.style.cssText = `
      background: #2b0a0a; color: white; padding: 22px; border-radius: 12px;
      border: 2px solid #8b0000; width: min(560px, 92vw); max-height: 80vh;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: auto;
    `;

    const title = document.createElement("h3");
    title.textContent = "Elegí una carta de tu mano";
    title.style.cssText = `margin: 0 0 14px 0; color: #f0eade; font-size: 1.3rem;`;

    const grid = document.createElement("div");
    grid.style.cssText = `
      display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
      gap: 10px; margin-bottom: 16px;
    `;

    const onlyServerCards = (Array.isArray(hand) ? hand : []).filter(c => c?.fromServer);

    if (onlyServerCards.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = "No tenés cartas elegibles en la mano.";
      empty.style.cssText = `opacity: .9`;
      modal.appendChild(title);
      modal.appendChild(empty);
    } else {
      modal.appendChild(title);

      onlyServerCards.forEach((c, i) => {
        const btn = document.createElement("button");
        
        btn.type = "button";
        btn.style.cssText = `
          display:flex; align-items:center; justify-content:center;
          padding: 14px; border-radius: 10px; cursor:pointer;
          border: 1px solid #6b1111; background:#3b0e0e; color:#fff;
          font-weight:600; transition: transform .07s ease;
        `;
        
        btn.onmouseover = () => (btn.style.transform = "scale(1.02)");
        btn.onmouseout  = () => (btn.style.transform = "scale(1.00)");
        btn.onclick = () => {
          document.body.removeChild(overlay);
          resolve(String(c.serverId)); // devolvemos el serverId
        };
        
        btn.textContent = String(c.t ?? c.label ?? c.serverId ?? `Carta ${i+1}`);
        grid.appendChild(btn);
      });

      modal.appendChild(grid);
    }

    const footer = document.createElement("div");
    footer.style.cssText = `display:flex; justify-content:flex-end; gap:10px;`;

    const cancel = document.createElement("button");
    cancel.textContent = "Cancelar";
    cancel.style.cssText = `
      padding: 10px 16px; background:#6c757d; color:#fff; border:none;
      border-radius: 8px; cursor:pointer; font-weight:600;
    `;
    cancel.onclick = () => { document.body.removeChild(overlay); resolve(null); };

    footer.appendChild(cancel);
    modal.appendChild(footer);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    overlay.onclick = (e) => {
      if (e.target === overlay) { document.body.removeChild(overlay); resolve(null); }
    };
  });
}


  function showPlaySetModal() {
    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.style.cssText = `
        position: fixed; inset: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.8); display: flex; align-items: center;
        justify-content: center; z-index: 10000;
      `;

      const modal = document.createElement("div");
      modal.style.cssText = `
        background: #2b0a0a; color: white; padding: 30px; border-radius: 12px;
        border: 2px solid #8b0000; max-width: 500px; text-align: center;
        box-shadow: 0 10px 30px rgba(0,0,0,0.5);
      `;

      const title = document.createElement("h3");
      title.textContent = "Set Robado Exitosamente";
      title.style.cssText = `margin: 0 0 16px 0; color: #f0eade; font-size: 1.5rem;`;

      const message = document.createElement("p");
      message.textContent = "¿Quieres jugar este set inmediatamente o agregarlo a tu lista de sets?";
      message.style.cssText = `margin: 0 0 24px 0; line-height: 1.5; font-size: 1.1rem;`;

      const buttonContainer = document.createElement("div");
      buttonContainer.style.cssText = `display: flex; gap: 16px; justify-content: center;`;

      const playButton = document.createElement("button");
      playButton.textContent = "Jugar Inmediatamente";
      playButton.style.cssText = `
        padding: 12px 24px; background: #28a745; color: white; border: none;
        border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 1rem; transition: all .2s;
      `;
      playButton.onmouseover = () => (playButton.style.background = "#218838");
      playButton.onmouseout = () => (playButton.style.background = "#28a745");
      playButton.onclick = () => {
        document.body.removeChild(overlay);
        resolve(true);
      };

      const addButton = document.createElement("button");
      addButton.textContent = "Agregar a Mi Lista";
      addButton.style.cssText = `
        padding: 12px 24px; background: #6c757d; color: white; border: none;
        border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 1rem; transition: all .2s;
      `;
      addButton.onmouseover = () => (addButton.style.background = "#5a6268");
      addButton.onmouseout = () => (addButton.style.background = "#6c757d");
      addButton.onclick = () => {
        document.body.removeChild(overlay);
        resolve(false);
      };

      buttonContainer.appendChild(playButton);
      buttonContainer.appendChild(addButton);
      modal.appendChild(title);
      modal.appendChild(message);
      modal.appendChild(buttonContainer);
      overlay.appendChild(modal);
      document.body.appendChild(overlay);

      overlay.onclick = (e) => {
        if (e.target === overlay) {
          document.body.removeChild(overlay);
          resolve(false);
        }
      };
    });
  }

  // ===============================
  // 🧮 groupByPlayer
  // ===============================
  function groupByPlayer(list) {
    const rows = (list ?? []).map((s, i) => ({
      id: s.id ?? s.set_id ?? `set_${i}`,
      playerName: s.player_name ?? s.playerName ?? s.player ?? `Jugador ${s.player_id ?? "?"}`,
      player_id: s.player_id,
      createdAt: s.created_at ?? s.timestamp ?? null,
      cards: Array.isArray(s.cards ?? s.cartas) ? (s.cards ?? s.cartas) : [],
      stolen: s.stolen || false,
      stolen_from_name: s.stolen_from_name || null,
      stolen_by_name: s.stolen_by_name || null,
      stolen_from_me: s.stolen_from_me || false,
      is_stolen_notification: s.is_stolen_notification || false,
      stolen_at: s.stolen_at || null,
    }));

    const byPlayer = new Map();
    for (const r of rows) {
      const k = r.playerName || "Jugador";
      if (!byPlayer.has(k)) byPlayer.set(k, []);
      byPlayer.get(k).push(r);
    }
    return Array.from(byPlayer.entries());
  }

  // ===============================
  // 🔄 Cargar sets jugados (memo)
  // ===============================
  const refreshPlayedSets = useCallback(async () => {
    if (!gameId) return;
    setPlayedSetsLoading(true);
    setPlayedSetsError(null);
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}/game/${gameId}/sets`, {
        headers: { "X-Player-Id": playerId ? String(playerId) : "" },
      });
      const text = await res.text();
      const parsed = text ? JSON.parse(text) : [];
      if (!res.ok) throw new Error(parsed?.detail || `${res.status} ${res.statusText}`);

      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.played_sets)
        ? parsed.played_sets
        : [];

      setPlayedSets(arr);
      setPlayedSetsGrouped(groupByPlayer(arr));
      setMesaSets(arr.map((set) => ({ ...set, cards: normalizeCards(set.cards) })));
    } catch (e) {
      setPlayedSets([]);
      setPlayedSetsGrouped([]);
      setMesaSets([]);
      setPlayedSetsError(e?.message || "Error al cargar sets.");
    } finally {
      setPlayedSetsLoading(false);
    }
  }, [gameId, playerId]);

  // ===============================
  // ➕ Agregar carta a set
  // ===============================
  async function onAddCardSet({ setId, effect_target_player_id, effect_secret_index }) {
  try {
    if (!setId) throw new Error("No se pudo identificar el set destino.");

    // 1) Elegir carta con modal
    const chosenCardId = await showCardPickerModal(myHand);
    if (!chosenCardId) return; // cancelado por el usuario

    // 2) Calcular índice de set (global) como venías haciendo
    let targetIndex = Number(String(setId).split("_")[1]);
    if (!Number.isFinite(targetIndex)) {
      const idx = (playedSets ?? []).findIndex(
        (s, i) => String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
      );
      if (idx < 0) throw new Error("No se encontró el índice del set destino.");
      targetIndex = idx;
    }

    // 3) Llamar backend (asegurando strings y parámetros de efecto)
    const requestBody = {
      game_id: gameId,
      player_id: playerId,
      card_ids: [String(chosenCardId)],
      target_set_index: targetIndex,
    };
    
    // Agregar parámetros de efecto si están presentes
    if (effect_target_player_id !== undefined && effect_secret_index !== undefined) {
      requestBody.effect_target_player_id = Number(effect_target_player_id);
      requestBody.effect_secret_index = Number(effect_secret_index);
    }
    
    const res = await gameService.AddCartToSet(requestBody);

    // 4) Refrescar mano y estados (igual que antes)
    await loadCards();

    setMesaSets((prev) =>
      prev.map((s, i) =>
        String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
          ? { ...s, cards: [...(s.cards || []), { t: chosenCardId }] }
          : s
      )
    );

    setPlayedSets((prev) =>
      prev.map((s, i) =>
        String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
          ? { ...s, cards: [...(s.cards || []), { t: chosenCardId }] }
          : s
      )
    );

    setPlayedSetsGrouped((prev) =>
      groupByPlayer(
        prev.flatMap(([, sets]) =>
          sets.map((s, i) =>
            String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
              ? { ...s, cards: [...(s.cards || []), { t: chosenCardId }] }
              : s
          )
        )
      )
    );

    return res;
  } catch (err) {
    console.error("Error al agregar carta al set :", err);
    setError(err.message || "No se pudo agregar la carta al set.");
  }
}

  // ➕ Agregar carta específica a set (sin modal)
  // ===============================
  async function addSpecificCardToSet({ setId, cardServerId, effect_target_player_id, effect_secret_index }) {
    try {
      console.log("🔧 addSpecificCardToSet called with:", { setId, cardServerId, effect_target_player_id, effect_secret_index });
      
      if (!setId) throw new Error("No se pudo identificar el set destino.");
      if (!cardServerId) throw new Error("No se especificó la carta a agregar.");

      // 1) Calcular índice de set (global)
      let targetIndex = Number(String(setId).split("_")[1]);
      if (!Number.isFinite(targetIndex)) {
        const idx = (playedSets ?? []).findIndex(
          (s, i) => String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
        );
        if (idx < 0) throw new Error("No se encontró el índice del set destino.");
        targetIndex = idx;
      }

      console.log("📊 Target set index:", targetIndex);

      // 2) Preparar request body
      
      const requestBody = {
        game_id: gameId,
        player_id: Number(playerId), // Forzar a número
        card_ids: [String(cardServerId)],
        target_set_index: targetIndex,
      };
      
      // Agregar parámetros de efecto si están presentes
      if (effect_target_player_id !== undefined && effect_secret_index !== undefined) {
        requestBody.effect_target_player_id = effect_target_player_id;
        requestBody.effect_secret_index = effect_secret_index;
      }
      
      console.log("📤 Request body:", requestBody);
      
      // 3) Llamar backend
      const res = await gameService.AddCartToSet(requestBody);
      
      console.log("✅ Backend response:", res);


      // 4) Refrescar estados
      await loadCards(true); // Limpiar selección después de agregar carta al set

      setMesaSets((prev) =>
        prev.map((s, i) =>
          String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
            ? { ...s, cards: [...(s.cards || []), { t: cardServerId }] }
            : s
        )
      );

      setPlayedSets((prev) =>
        prev.map((s, i) =>
          String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
            ? { ...s, cards: [...(s.cards || []), { t: cardServerId }] }
            : s
        )
      );

      setPlayedSetsGrouped((prev) =>
        groupByPlayer(
          prev.flatMap(([, sets]) =>
            sets.map((s, i) =>
              String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
                ? { ...s, cards: [...(s.cards || []), { t: cardServerId }] }
                : s
            )
          )
        )
      );

      return res;
    } catch (err) {
      console.error("Error al agregar carta específica al set:", err);
      throw err; // Re-throw para que Mesa.jsx pueda manejarlo
    }
  }

  const selectedEventCard = useMemo(() => {
    console.log("--- 🔍 Recalculando selectedEventCard ---");
    console.log("Estado eventToPlay:", eventToPlay);
    console.log("IDs seleccionados:", selected);

    if (eventToPlay) {
      console.log("-> Devuelve 'eventToPlay'");
      return eventToPlay;
    }

    if (selected.length !== 1) {
      console.log("-> Devuelve null (selected.length no es 1)");
      return null;
    }

    const card = myHand.find((c) => c.id === selected[0]);
    console.log("Carta encontrada en mano:", card);

    if (!card) {
      console.log("-> Devuelve null (carta no encontrada en mano)");
      return null;
    }

    // IMPORTANTE: Revisa que los nombres aquí sean EXACTOS
    const eventNames = [
      "Card Trade",
      "Card trade", // Variante con minúscula para compatibilidad
      "Another victim",
      "Look into the ashes",
      "Dead card folly",
      "Dead Card Folly", // Variante con mayúsculas
      "Early train to Paddington",
      "Delay the murderer's escape!",
      "Cards off the table",
      "And then there was one more...",
      "Point your Suspicions",
      // ... (añade CUALQUIER otra carta de evento)
    ];

    if (eventNames.includes(card.t)) {
      console.log(`-> DEVUELVE CARTA DE EVENTO: '${card.t}'`);
      return card;
    }

    console.log(`-> Devuelve null (Carta '${card.t}' NO es un evento conocido)`);
    return null;
  }, [selected, myHand, eventToPlay]);

  const computedDisableJugarEvent = useMemo(() => {
    console.log("--- 🚫 Recalculando botón Jugar Evento ---");
    
    if (loading) {
      console.log("-> Deshabilitado por: loading=true");
      return true;
    }

    console.log("Valor de selectedEventCard:", selectedEventCard);
    if (!selectedEventCard) {
      console.log("-> Deshabilitado por: !selectedEventCard");
      return true;
    }
    
    const cardName = selectedEventCard.t;
    console.log("Nombre de la carta:", cardName);

    // Lógica para cartas que necesitan un oponente
    if (cardName === "Card Trade" || cardName === "Card trade" || cardName === "Another Victim") {
      console.log(`Es '${cardName}', necesita oponente.`);
      console.log("Valor de selectedOpponentId:", selectedOpponentId);
      
      if (!selectedOpponentId) {
        console.log("-> Deshabilitado por: !selectedOpponentId");
        return true;
      }
    }
    
    // ... (aquí puedes añadir más 'else if' para otras cartas)

    console.log("✅ -> HABILITADO");
    return false; // Si pasó todo, se habilita

  }, [selectedEventCard, selectedOpponentId, loading, eventToPlay]);




  // JUGAR CARTA DE EVENTO
  // Estado para controlar el modal de descarte en modo pick
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [pendingDiscardCard, setPendingDiscardCard] = useState(false);

  // Estado para controlar "And then there was one more..."
  const [pendingOneMoreSecretCard, setPendingOneMoreSecretCard] = useState(null);

  async function onJugarEvent(extraDataParam = null) {

    const card = extraDataParam
      ? eventToPlay
      : myHand.find(c => c.id === selected[0]);

    if (!card) {
      if (!extraDataParam) setError("Debes seleccionar una carta.");
      else setError("Error de evento: no se encontró la carta guardada.");
      return;
    }

    if (extraDataParam === null && selected.length !== 1) {
      setError("Debes seleccionar exactamente UNA carta.");
      return;
    }
    let cardName = card.t;

    // Si es la carta especial "Look into the ashes", mostrar el modal de descarte en modo pick
    if (cardName === "Look into the ashes") {
      setPendingDiscardCard({ card });
      setShowDiscardModal(true);
      return;
    }

    // Si es "And then there was one more...", necesita selección de secreto + jugador
    if (card.t === "And then there was one more...") {
      console.log("🎴 Detectada carta 'And then there was one more...', estableciendo pendingOneMoreSecretCard", card);
      setPendingOneMoreSecretCard(card);
      return;
    }

    // Si es "Dead Card Folly", guardar para pedir dirección después
    if (extraDataParam === null && (card.t === "Dead Card Folly" || card.t === "Dead card folly")) {
      setEventToPlay(card);
      return;
    }

    // Esto es "Card trade"
    if (cardName === "Card trade") {
      cardName = "Card Trade";
    }

    if (cardName === "Card Trade" && extraDataParam === null) {
      if (!selectedOpponentId) {
        setError("Selecciona un oponente para 'Card Trade'.");
        return;
      }

      // 1. Pedir la CARTA PROPIA que se quiere dar
      const ownCardIndexInput = prompt(
        `Escribe el índice de la carta de TU mano que quieres intercambiar (0 a ${
          myHand.length - 1
        }):`
      );
      const ownCardIndex = parseInt(ownCardIndexInput, 10);

      if (isNaN(ownCardIndex) || ownCardIndex < 0 || ownCardIndex >= myHand.length) {
        alert("Índice de carta propia inválido.");
        return;
      }

      // 2. Pedir el ÍNDICE DEL OPONENTE (a ciegas)
      const targetCardIndexInput = prompt(
        `Escribe el índice de la carta del OPONENTE que quieres tomar (0, 1, 2...):`
      );
      const targetCardIndex = parseInt(targetCardIndexInput, 10);

      if (isNaN(targetCardIndex) || targetCardIndex < 0) {
        alert("Índice de carta objetivo inválido.");
        return;
      }

      extraDataParam = {
        target_player_id: selectedOpponentId,
        player_card_index: ownCardIndex,
        target_player_card_index: targetCardIndex, 
      };
    }

    // Early train to paddington y Delay the murderer's escape: refrescar todo el estado
    console.log("🚂 Verificando Early train:", cardName, "===", "Early train to Paddington", "?", cardName === "Early train to Paddington");
    if (cardName === "Early train to Paddington" || cardName === "Delay the murderer's escape!") {
      console.log("✅ Entrando en bloque de Early train to Paddington");
      setLoading(true);
      setError("");
      setEventToPlay(null);
      try {

        await gameService.playEventCard({
          gameId: gameId,
          playerId: playerId,
          cardName: cardName,
          extraData: {}
        });

        await loadCards(true); // Limpiar selección después de jugar evento
        await refreshDecksCount();
        await refreshPlayedSets();
        await refreshTurnInfo(); // Actualizar info del turno
        setSelected([]);
        setDiscardVersion(v => v + 1); // Forzar actualización de la pila de descarte
        loadCards(true); // Limpiar selección después de jugar evento
      } catch (error) {

        setError(error.message || "Error al jugar la carta.");
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    setError("");
    //setEventToPlay(null);

    try {
      const data = extraDataParam || {};
      const response = await gameService.playEventCard({
        playerId: playerId,
        gameId: gameId,
        cardName: cardName,
        extraData: data
      });
      const effect = response?.effect_applied;
      const phase = effect?.phase;

      // Si el evento devuelve una "fase", significa que es un evento
      // de varios pasos y DEBE permanecer activo.
      if (
        phase === "voting" ||
        phase === "conclusion" ||
        phase === "selection" ||
        phase === "selecting_cards"
      ) {
        console.log(`Evento ${cardName} en fase: ${phase}. Manteniendo activo.`);
        // Aseguramos que la carta siga en el estado 'eventToPlay'
        // para las siguientes llamadas (handleEventVoting, etc.)
        setEventToPlay(card);
      } else {
        // Es un evento de un solo paso o ha terminado. Limpiamos.
        console.log(`Evento ${cardName} completado o de un solo paso.`);
        setEventToPlay(null);
        setSelected([]);
        setSelectedOpponentId(null);
        await loadCards(true); // Limpiar selección
      }

      // Recargar estado después de jugar el evento
      await loadCards();
      await refreshPlayedSets();
      await refreshTurnInfo(); // Actualizar info del turno (cartas_por_levantar, fase, etc.)
      setDiscardVersion(v => v + 1); // Forzar actualización de la pila de descarte
      console.log("✅ Carta de evento jugada correctamente:", response);
    } catch (error) {
      setError(error.message || "Error al jugar la carta.");
      throw error; // Re-lanzar el error para que el llamador pueda manejarlo
    } finally {
      setLoading(false);
    }
  }

  // Handler para cuando el usuario elige una carta del descarte en el modal
  async function handlePickDiscardCard(cardServerId) {
    if (!pendingDiscardCard || !cardServerId) return;
    setLoading(true);
    setError("");
    try {
      // Usar solo playEventCard con extra_data.card_selection
      await gameService.playEventCard({
        gameId,
        playerId,
        cardName: pendingDiscardCard.card.t,
        extraData: { card_selection: cardServerId },
      });
      await loadCards(true); // Limpiar selección después de tomar del descarte
      await refreshPlayedSets();
      await refreshTurnInfo(); // Actualizar info del turno
      setSelected([]);
      setShowDiscardModal(false);
    } catch (err) {
      setError(err?.message || "Error al tomar carta del descarte");
    } finally {
      setLoading(false);
      setPendingDiscardCard(false);
    }
  }

  // Handler para "Point your Suspicions" - Fase 2: Enviar MI VOTO
  async function submitEventVote(votedPlayerId) {
    const cardName = eventToPlay?.t || "Point your Suspicions";

    if (votedPlayerId === undefined) {
      setError("Se requiere un ID de jugador para votar.");
      return;
    }

    console.log(`🗳️ Enviando MI voto por ${votedPlayerId} a la API...`);
    setLoading(true);
    setError("");

    try {
      // CADA jugador llama a playEventCard para enviar su voto
      // Ahora usamos "voted_player_id" en lugar de "votes" (estilo Dead Card Folly)
      const payload = {
        playerId: playerId,
        gameId: gameId,
        cardName: cardName,
        extraData: { voted_player_id: parseInt(votedPlayerId) },
      };
      console.log("🗳️ Enviando payload de voto:", payload);
      const response = await gameService.playEventCard(payload);

      console.log("Respuesta de mi voto:", response);
      return response;
    } catch (error) {
      setError(error.message || "Error al enviar el voto.");
      throw error;
    } finally {
      setLoading(false);
    }
  }

  // Handler para "Point your Suspicions" - Fase 3: Revelar Secreto
  async function handleEventReveal(suspectId, secretIndex) {
    if (!eventToPlay || eventToPlay.t !== "Point your Suspicions") {
      setError("No hay un evento de 'Point your Suspicions' activo.");
      return;
    }
    if (suspectId === undefined || secretIndex === undefined) {
       setError("Se requiere un sospechoso y un índice de secreto.");
       return;
    }
    
    console.log(`🤫 Enviando revelación (Fase 3). Sospechoso: ${suspectId}, Secreto: ${secretIndex}`);
    setLoading(true);
    setError("");

    try {
      const response = await gameService.playEventCard({
        playerId: playerId,
        gameId: gameId,
        cardName: eventToPlay.t, // Usamos la carta guardada en el estado
        extraData: {
          phase: "reveal_secret",
          suspect_id: Number(suspectId),
          secret_index: Number(secretIndex)
        }
      });
      
      console.log("Respuesta de Fase 3 (revelado):", response);

      // ¡AHORA SÍ! El evento ha terminado.
      // El backend habrá descartado la carta y avanzado la fase del turno.
      
      // Limpiamos todo
      setEventToPlay(null);
      setSelected([]);
      setSelectedOpponentId(null);

      // Recargamos todo el estado
      await loadCards(true); // Limpiar selección
      await refreshPlayedSets();
      await loadSecrets(); // Actualizar secretos (el del sospechoso)
      await refreshTurnInfo(); // IMPORTANTE: coger la nueva fase de turno
      
      // Forzar recarga de todos los secretos con índices revelados
      loadedSecretsRef.current = false; 

    } catch (error) {
      setError(error.message || "Error al revelar el secreto.");
    } finally {
      setLoading(false);
    }
  }

  // Handler para "And then there was one more..."
  async function handleOneMoreSecret(secretCard, targetPlayerId, originPlayerId, secretIndex) {
    if (!pendingOneMoreSecretCard || !secretCard || !targetPlayerId || !originPlayerId) {
      console.warn("⚠️ Faltan parámetros para 'And then there was one more':", {
        hasPendingCard: !!pendingOneMoreSecretCard,
        hasSecretCard: !!secretCard,
        hasTargetPlayerId: !!targetPlayerId,
        hasOriginPlayerId: !!originPlayerId,
      });
      return;
    }
    
    setLoading(true);
    setError("");
    try {
      console.log("🎴 Jugando 'And then there was one more...' con:", {
        cardName: pendingOneMoreSecretCard.t,
        secretCard,
        originPlayerId,
        targetPlayerId,
        secretIndex
      });

      const response = await gameService.playEventCard({
        gameId,
        playerId,
        cardName: pendingOneMoreSecretCard.t,
        extraData: { 
          secret_card: secretCard, 
          source_player_id: Number(originPlayerId),  // ← CORREGIDO: backend espera source_player_id
          target_player_id: Number(targetPlayerId),
          secret_index: Number(secretIndex)
        },
      });

      console.log("✅ Respuesta del backend:", response);

      await loadCards(true); // Limpiar selección
      await refreshPlayedSets();
      await loadSecrets(); // Actualizar secretos
      await refreshTurnInfo(); // Actualizar info del turno (incluyendo cartas_por_levantar)

      // Forzar recarga de todos los secretos con índices revelados
      loadedSecretsRef.current = false;

      setSelected([]);
      setPendingOneMoreSecretCard(null);

      console.log("🔄 Secretos actualizados después de jugar carta");
    } catch (err) {
      console.error("❌ Error al jugar 'And then there was one more...':", err);
      setError(err?.message || "Error al ocultar el secreto");
    } finally {
      setLoading(false);
    }
  }

  // Handler para robar secreto revelado (reutiliza lógica de "And then there was one more...")
  async function handleStealRevealedSecret(secretCard, secretIndex, victimPlayerId) {
    if (!secretCard || secretIndex === undefined || !victimPlayerId) {
      console.warn("⚠️ Faltan parámetros para robar secreto:", {
        hasSecretCard: !!secretCard,
        hasSecretIndex: secretIndex !== undefined,
        hasVictimPlayerId: !!victimPlayerId,
      });
      return;
    }
    
    setLoading(true);
    setError("");
    
    try {
      console.log("🔍 Robando secreto revelado:", {
        secretCard,
        victimPlayerId,
        thiefPlayerId: playerId,
        secretIndex
      });

      // Enviar flag especial _is_steal_revealed para que el backend no valide carta en mano
      const response = await gameService.playEventCard({
        gameId,
        playerId,
        cardName: "And then there was one more...",
        extraData: { 
          secret_card: secretCard,
          source_player_id: Number(victimPlayerId),  // Quien TIENE el secreto
          target_player_id: Number(playerId),        // Quien lo RECIBE (tú)
          secret_index: Number(secretIndex),
          _is_steal_revealed: true  // Flag para backend: no validar carta en mano
        },
      });

      console.log("✅ Secreto robado exitosamente:", response);

      // Actualizar todos los estados
      await loadCards(true);
      await refreshPlayedSets();
      await loadSecrets();
      await refreshTurnInfo();

      // Forzar recarga de secretos
      loadedSecretsRef.current = false;

      setSelected([]);

      console.log("🔄 Secretos actualizados después de robar");
    } catch (err) {
      console.error("❌ Error al robar secreto revelado:", err);
      setError(err?.message || "Error al robar el secreto");
      throw err;
    } finally {
      setLoading(false);
    }
  }

  // ===============================
  // 🔁 Inicialización
  // ===============================
  const didInitRef = useRef(false);

  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;

    (async () => {
      console.log("🚀 Iniciando carga de useMesaGame, gameId:", gameId, "playerId:", playerId);
      if (!gameId) {
        setError("Falta gameId o playerId.");
        return;
      }
      await ensureGameStarted();
      const count = await loadCards();
      // No auto-reponer si la última carta jugada fue 'Early train to Paddington'
      const lastEvent = eventToPlay?.t || selectedCard?.t;
      if (AUTO_FILL_ON_ENTER && count < HAND_TARGET && lastEvent !== "Early train to Paddington") {
        await autoReponer(count);
      }
      console.log("📞 Llamando a refreshTurnInfo...");
      await refreshTurnInfo();
      console.log("✅ refreshTurnInfo completado");
      await refreshDecksCount();
      await loadDraftCards();
      await loadSecrets();
      await refreshPlayedSets();
    })();

    return () => clearDeckRemainingLS(gameId);
  }, [
    gameId,
    playerId,
    ensureGameStarted,
    loadCards,
    autoReponer,
    refreshTurnInfo,
    refreshDecksCount,
    loadDraftCards,
    loadSecrets,
    refreshPlayedSets,
  ]);
  
  // Carga inicial de sets y draft (solo una vez al inicio)
  useEffect(() => {
    if (!gameId) return;
    refreshPlayedSets();
    loadDraftCards();
  }, [gameId, refreshPlayedSets, loadDraftCards]);

  // Cargar secretos de todos los jugadores si soy asesino o cómplice
  // Solo se ejecuta cuando cambia myRole, no en cada render
  useEffect(() => {
    // Solo cargar una vez cuando se identifica el rol
    if (myRole === "murderer" || myRole === "accomplice") {
      console.log("🔍 Cargando secretos de todos los jugadores (rol detectado)");
    }
    // Intencionalmente sin dependencias adicionales para evitar re-cargas
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myRole]);


  // ===============================
  // ⏭️ Fin de turno
  // ===============================
  async function onEndTurn() {
    if (finished) return setError("Partida finalizada.");
    if (!isMyTurn) return setError("No es tu turno.");
    setLoading(true);
    setError("");
    try {
      await gameService.endTurn({ gameId, playerId });
      setShowTurnEnded(true);
      setTimeout(() => setShowTurnEnded(false), 2500);
      await refreshTurnInfo();
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  // ===============================
  // 📤 Return del hook
  // ===============================
  return {
    state: {
      discardVersion,
      myHand,
      selected,
      setSelected,
      remainingDeck,
      finished,
      winner,
      currentPlayerName,
      draftSelected,
      isMyTurn,
      loading,
      error,
      mesaSets,
      draftCards,
      draftLoading,
      draftError,
      mySecrets,
      showTurnEnded,
      playedSets,
      playedSetsGrouped,
      playedSetsLoading,
      playedSetsError,
      disableJugarEvent: computedDisableJugarEvent,
      selectedOpponentId,
      opponents,
      eventToPlay,
      showDiscardModal,
      pendingDiscardCard,
      pendingOneMoreSecretCard,
      // Información de asesino y cómplice
      myRole,
      murdererInfo,
      accompliceInfo,
      allPlayersSecrets,
    },
    actions: {
      onReponer,
      onDescartar,
      onJugarSet,
      onStealSet,
      takeDraftCard,
      onEndTurn,
      toggleDraftSelect,
      toggleSelected,
      refreshPlayedSets,
      refreshTurnInfo,
      onAddCardSet,
      addSpecificCardToSet, // Nueva función para agregar carta específica
      setDraftCards,
      loadDraftCards,
      loadAllPlayersSecrets,
      loadSecrets,
      loadCards, // Exportar loadCards para recargar la mano manualmente
      onJugarEvent,
      cancelEvent: () => {
        setEventToPlay(null);
        setSelected([]);
        setSelectedOpponentId(null);
      },
      setShowDiscardModal,
      handlePickDiscardCard,
      handleOneMoreSecret, // Nuevo
      handleStealRevealedSecret, // Nuevo - Robar secreto revelado
      setPendingOneMoreSecretCard, // Nuevo
      setSelectedOpponentId,
      submitEventVote,
      handleEventReveal,
    },
    helpers: { HAND_TARGET, normalizeCards },
  };
}
=======
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
// Estado para forzar actualización de la pila de descarte
// (debe ir dentro del hook, no aquí)
import { handService, cardService, gameService } from "../services/apiService.js";
import API_CONFIG from "../config/api.js";

const HAND_TARGET = 6;
const POLL_MS = 2500;
const AUTO_FILL_ON_ENTER = false;

export function useMesaGame({ gameId, playerId }) {
  // ...existing state and hooks...
  // Handler para confirmar el oponente de "Cards off the table"
  // Debe estar después de la declaración de todos los estados y setters
    const handleCardsOffTheTableConfirm = async (targetPlayerId) => {
      setLoading(true);
      setError("");
      try {
        await gameService.playEventCard({
          gameId,
          playerId,
          cardName: pendingCardsOffTheTableCard.t,
          extraData: { target_player_id: targetPlayerId }
        });
        await loadCards();
        await refreshPlayedSets();
        await refreshTurnInfo();
        // Refrescar el estado de todos los jugadores (manos/secretos)
        if (typeof loadAllPlayersSecrets === 'function' && Array.isArray(opponents)) {
          await loadAllPlayersSecrets([...(opponents || []), { id: playerId }], true);
        }
        setSelected([]);
        setShowCardsOffTheTableModal(false);
        setPendingCardsOffTheTableCard(null);
      } catch (err) {
        setError(err?.message || "Error al jugar la carta.");
      } finally {
        setLoading(false);
      }
    };
  // Estado para forzar actualización de la pila de descarte
  const [discardVersion, setDiscardVersion] = useState(0);
  // --- Estado principal ---
  const [myHand, setMyHand] = useState([]);
  const [selected, setSelected] = useState([]);
  const [remainingDeck, setRemainingDeck] = useState(null);
  const [finished, setFinished] = useState(false);
  const [winner, setWinner] = useState(null);
  const [mySecrets, setMySecrets] = useState([]);
  
  // Estados para rastrear al asesino y cómplice
  const [murdererInfo, setMurdererInfo] = useState(null); // { playerId, playerName }
  const [accompliceInfo, setAccompliceInfo] = useState(null); // { playerId, playerName }
  const [myRole, setMyRole] = useState(null); // "murderer", "accomplice", o null
  const [allPlayersSecrets, setAllPlayersSecrets] = useState({}); // { playerId: { secrets: [], revealedIndexes: [] } }

  const [currentPlayerId, setCurrentPlayerId] = useState(null);
  const [currentPlayerName, setCurrentPlayerName] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [draftCards, setDraftCards] = useState([]);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState(null);
  const [draftSelected, setDraftSelected] = useState([]);

  const [mesaSets, setMesaSets] = useState([]);
  const [showTurnEnded, setShowTurnEnded] = useState(false);

  // Sets jugados
  const [playedSets, setPlayedSets] = useState([]);
  const [playedSetsGrouped, setPlayedSetsGrouped] = useState([]);
  const [playedSetsLoading, setPlayedSetsLoading] = useState(false);
  const [playedSetsError, setPlayedSetsError] = useState(null);

  const draftPollingBusyRef = useRef(false);

  const [selectedOpponentId, setSelectedOpponentId] = useState(null);
  const [opponents, setOpponents] = useState([]);

  //Estado para Jugar Evento
  const [eventToPlay, setEventToPlay] = useState(null);

  const toggleDraftSelect = useCallback((key) => {
    // normalize to numeric index when possible
    try {
      console.debug('toggleDraftSelect called with', key);
    } catch (e) {}
    setDraftSelected((prev) => {
      const isNumber = typeof key === 'number' || (!Number.isNaN(Number(key)) && String(key).trim() !== '');
      const idx = isNumber ? Number(key) : key;
      const existsIndex = prev.findIndex((v) => v === idx || v === String(idx));
      if (existsIndex >= 0) {
        return prev.filter((v) => !(v === idx || v === String(idx)));
      }
      return [...prev, idx];
    });
  }, []);

  const toggleSelected = useCallback((cardId) => {
    setSelected((prev) => {
      if (prev.includes(cardId)) {
        return prev.filter((id) => id !== cardId);
      }
      return [...prev, cardId];
    });
  }, []);

  const isMyTurn =
    currentPlayerId != null &&
    playerId != null &&
    String(currentPlayerId) === String(playerId);

  const selectedCard = (Array.isArray(selected) && selected.length === 1)
    ? myHand.find(c => c.id === selected[0])
    : null;



  // --- Utilidades HTTP ---
  async function api(path, { method = "GET", body, playerId } = {}) {
    const headers = { "X-Player-Id": String(playerId ?? "") };
    if (method !== "GET") headers["Content-Type"] = "application/json";
    const res = await fetch(`${API_CONFIG.BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const err = new Error(data?.detail || `${res.status} ${res.statusText}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function normalizeCards(raw) {
    const arr = Array.isArray(raw) ? raw : [];
    return arr.map((c, i) => {
      const serverId =
        typeof c === "string"
          ? String(c).trim()
          : String(c.id ?? c.uid ?? c.codigo ?? `c_${i}`).trim();
      const label =
        typeof c === "string"
          ? String(c).trim()
          : String(c.t ?? c.name ?? c.label ?? c.codigo ?? `C${i + 1}`).trim();
      return { id: `${serverId}::${i}`, serverId, t: label, fromServer: true };
    });
  }

  // ===============================
  // 🔐 Secrets
  // ===============================
  const loadSecrets = useCallback(async () => {
    if (!gameId || Number.isNaN(Number(playerId))) return;
    try {
      const url = `/game/${encodeURIComponent(gameId)}/secretos?player_id=${playerId}`;
      const data = await api(url, { method: "GET", playerId });
      const arr = Array.isArray(data?.secrets) ? data.secrets : Array.isArray(data) ? data : [];
      setMySecrets(arr);
      
      // Identificar el rol del jugador actual
      const hasMurderer = arr.some(s => s === "You're the Murderer!!");
      const hasAccomplice = arr.some(s => s === "You're the Accomplice!" || s === "You're the Accomplice!!");
      
      if (hasMurderer) {
        setMyRole("murderer");
      } else if (hasAccomplice) {
        setMyRole("accomplice");
      } else {
        setMyRole(null);
      }
    } catch {
      setMySecrets(["S1", "S2", "S3"]); // fallback visual
    }
  }, [gameId, playerId]);

  // Función para cargar los secretos de todos los jugadores
  // Acepta una lista de jugadores como parámetro
  const loadingSecretsRef = useRef(false);
  const loadedSecretsRef = useRef(false);

  const loadAllPlayersSecrets = useCallback(async (players, force = false) => {
    if (!gameId || !players || !Array.isArray(players) || players.length === 0) return;
    
    // Evitar cargas duplicadas (a menos que sea forzado)
    if (!force && (loadingSecretsRef.current || loadedSecretsRef.current)) {
      console.log("⏭️ Saltando carga de secretos (ya cargado o en proceso)");
      return;
    }

    if (force) {
      console.log("🔄 Forzando recarga de secretos...");
      loadedSecretsRef.current = false;
    }
    
    loadingSecretsRef.current = true;
    console.log("🔄 Cargando secretos de", players.length, "jugadores...");
    
    try {
      // Usar el endpoint /players que devuelve información completa incluyendo estado de revelación
      const url = `/player/game/${encodeURIComponent(gameId)}/players`;
      const playersData = await api(url, { playerId });
      
      console.log("📊 Datos crudos del endpoint /players:", playersData);
      
      const secretsMap = {};
      
      // Procesar los datos de cada jugador
      for (const playerData of playersData) {
        const playerIdKey = playerData.id;
        
        console.log(`🔍 Procesando jugador ${playerIdKey} (${playerData.name}):`, playerData.secrets);
        
        // Extraer secretos y índices revelados
        const secrets = (playerData.secrets || []).map(s => s.type || s.value || s);
        const revealedIndexes = (playerData.secrets || [])
          .map((s, idx) => {
            const isRevealed = s.revealed || s.is_revealed;
            console.log(`  Secreto[${idx}]: ${s.type || s.value || s}, revealed=${isRevealed}`);
            return isRevealed ? idx : -1;
          })
          .filter(idx => idx !== -1);
        
        secretsMap[playerIdKey] = {
          secrets,
          revealedIndexes
        };
        
        console.log(`✅ Jugador ${playerIdKey}: ${revealedIndexes.length} secretos revelados en índices:`, revealedIndexes);
        
        // Identificar al asesino y al cómplice
        if (secrets.includes("You're the Murderer!!")) {
          setMurdererInfo({ playerId: playerIdKey, playerName: playerData.name });
        }
        if (secrets.includes("You're the Accomplice!") || secrets.includes("You're the Accomplice!!")) {
          setAccompliceInfo({ playerId: playerIdKey, playerName: playerData.name });
        }
      }
      
      setAllPlayersSecrets(secretsMap);
      loadedSecretsRef.current = true;
      console.log("✅ Secretos cargados correctamente con índices revelados:", secretsMap);
    } catch (error) {
      console.error("Error cargando secretos de todos los jugadores:", error);
    } finally {
      loadingSecretsRef.current = false;
    }
  }, [gameId, playerId]);

  // ===============================
  // ⚙️ Lógica de cartas / turnos
  // ===============================
  const finishGameSafe = useCallback(async () => {
    try {
      const res = await api(`/game/${encodeURIComponent(gameId)}/finish-game`, {
        method: "POST",
        playerId,
      });
      setWinner(res?.winner || null);
    } catch {
      /* noop */
    }
  }, [gameId, playerId]);

  const setDeckRemainingLS = useCallback(
    (id, remaining) => {
      setRemainingDeck(remaining);
      localStorage.setItem(`deck_remaining_${id}`, String(remaining));
      window.dispatchEvent(new CustomEvent("deck:update", { detail: { gameId: id, remaining } }));
      if (typeof remaining === "number" && remaining <= 0) {
        setFinished(true);
        finishGameSafe().catch(() => {});
      }
    },
    [finishGameSafe]
  );

  function clearDeckRemainingLS(id) {
    setRemainingDeck(null);
    setFinished(false);
    setWinner(null);
    localStorage.removeItem(`deck_remaining_${id}`);
  }

  const ensureGameStarted = useCallback(async () => {
    if (!gameId) return;
    const flagKey = `game_started_${gameId}`;
    if (localStorage.getItem(flagKey) === "true") return;
    try {
      await gameService.start({ game_id: String(gameId), host_id: Number(playerId) });
      localStorage.setItem(flagKey, "true");
    } catch (err) {
      const msg = (err?.message || "").toLowerCase();
      if (msg.includes("ya ha") || msg.includes("started")) {
        localStorage.setItem(flagKey, "true");
      }
    }
  }, [gameId, playerId]);

  const refreshTurnInfo = useCallback(async () => {
    if (!gameId) return;
    try {
      const info = await api(`/game/${encodeURIComponent(gameId)}/turns`, { playerId });
      setCurrentPlayerId(info.current_player_id);
      setCurrentPlayerName(info.current_player_name);

      // Obtener la información completa de los jugadores desde /player/game/${gameId}/players
      console.log("🔍 Cargando jugadores desde /player/game/${gameId}/players...");
      const playersData = await api(`/player/game/${encodeURIComponent(gameId)}/players`, { playerId });
      console.log("✅ Jugadores cargados:", playersData);
      console.log("🆔 Mi playerId:", playerId, "tipo:", typeof playerId);
      
      if (playersData && Array.isArray(playersData)) {
        console.log("📋 Todos los jugadores:");
        playersData.forEach(p => {
          console.log(`  - ID: ${p.id} (tipo: ${typeof p.id}), Nombre: ${p.name}, ¿Es mi ID?: ${String(p.id) === String(playerId)}`);
        });
        
        const otherPlayers = playersData.filter(
          (p) => String(p.id) !== String(playerId)
        );
        console.log("👥 Opponents filtrados:", otherPlayers);
        setOpponents(otherPlayers);
      }
    } catch (err) {
      console.error("❌ Error en refreshTurnInfo:", err);
    }
  }, [gameId, playerId]);

  const refreshDecksCount = useCallback(async () => {
    if (!gameId) return;
    try {
      const d = await api(`/game/${encodeURIComponent(gameId)}/decks`, { playerId });
      setDeckRemainingLS(gameId, d.regular_deck_count);
    } catch {
      /* noop */
    }
  }, [gameId, playerId, setDeckRemainingLS]);

  const loadCards = useCallback(async (clearSelection = false) => {
    if (!gameId) return 0;
    setLoading(true);
    setError("");
    try {
      const data = await handService.get(Number(playerId), String(gameId));
      const normalized = normalizeCards(data?.cards).slice(0, HAND_TARGET);
      setMyHand(normalized);
      // Solo limpiar selección si se solicita explícitamente
      if (clearSelection) {
        setSelected([]);
      }
      return normalized.length;
    } catch (e) {
      setError(e?.message || String(e));
      return 0;
    } finally {
      setLoading(false);
    }
  }, [gameId, playerId]);

  const autoReponer = useCallback(
    async (startingLen = 0) => {
      if (!gameId || finished) return;
      let safety = 20;
      let len = startingLen;
      while (safety-- > 0 && len < HAND_TARGET && !finished) {
        try {
          await ensureGameStarted();
        } catch {
          /* noop */
        }
        const res = await cardService.drawFromDeck({ gameId, playerId });
        const normalized = normalizeCards(res?.player_hand).slice(0, HAND_TARGET);
        setMyHand(normalized);
        len = normalized.length;
        if (typeof res?.remaining_deck === "number") setDeckRemainingLS(gameId, res.remaining_deck);
        if (len >= HAND_TARGET) break;
      }
    },
    [gameId, playerId, finished, ensureGameStarted, setDeckRemainingLS]
  );

  const loadDraftCards = useCallback(async () => {
    if (!gameId || Number.isNaN(Number(playerId)) || finished) return;
    setDraftLoading(true);
    setDraftError(null);

    try {
      const url = `/game/get-deck-top?game_id=${encodeURIComponent(gameId)}&player_id=${playerId}`;
      const data = await api(url, { method: "GET", playerId });
      if (Array.isArray(data?.top_cards) && data.top_cards.length > 0) {
        setDraftCards(normalizeCards(data.top_cards));
      } else {
        setDraftError("No se recibieron cartas del draft (top_cards vacío).");
        setDraftCards([]);
      }
    } catch {
      setDraftError("No se pudieron cargar las cartas del draft.");
      setDraftCards([]);
    } finally {
      setDraftLoading(false);
    }
  }, [gameId, playerId, finished]);

  async function onReponer() {
    if (finished) return setError("Partida finalizada.");
    try {
      await ensureGameStarted();
      const res = await cardService.drawFromDeck({ gameId, playerId });
      setMyHand(normalizeCards(res?.player_hand).slice(0, HAND_TARGET));
      if (typeof res?.remaining_deck === "number") setDeckRemainingLS(gameId, res.remaining_deck);
      await refreshTurnInfo();
      await refreshDecksCount();
    } catch (e) {
      setError(e?.message || String(e));
    }
  }

  // ===============================
  // 🃏 Tomar carta del draft
  // ===============================
  async function takeDraftCard(draftIndex) {
    if (finished) return setDraftError('Partida finalizada.');
    if (!isMyTurn) return setDraftError('No es tu turno para tomar del draft.');
    if (myHand.length >= HAND_TARGET) return setDraftError('No puedes tomar una carta del draft porque tu mano ya tiene 6 cartas');

    // Validate index
    if (!Number.isFinite(draftIndex) || draftIndex < 0 || draftIndex >= (draftCards?.length || 0)) {
      return setDraftError('Índice de carta de draft inválido');
    }

    // Optimistic update: remove from draft and append to hand locally
    const prevDraft = draftCards.slice();
    const prevHand = myHand.slice();
    const optimisticCard = { ...(draftCards[draftIndex] || {}), fromServer: false };

    const newDraft = prevDraft.filter((_, i) => i !== draftIndex);
    setDraftCards(newDraft);
    setMyHand((prev) => {
      const appended = [...(prev || []), optimisticCard].slice(0, HAND_TARGET);
      return appended;
    });

    setDraftLoading(true);
    setDraftError(null);
    // helper: retry wrapper for transient errors
    async function callWithRetries(attempts = 3, delayMs = 300) {
      let lastErr = null;
      for (let i = 0; i < attempts; i++) {
        try {
          console.debug('takeDraftCard: calling API attempt', i + 1, { gameId, playerId, draftIndex });
          const resp = await cardService.takeFromDraft({ gameId, playerId, draftIndex });
          console.debug('takeDraftCard: API response', resp);
          return resp;
        } catch (err) {
          lastErr = err;
          const status = err?.status || (err?.data && err.data.status) || null;
          // If 404 or 400, don't retry
          if (status === 404 || status === 400 || String(err?.message || '').toLowerCase().includes('not found')) {
            throw err;
          }
          // transient: wait and retry
          const wait = delayMs * Math.pow(2, i);
          console.warn('takeDraftCard: transient error, retrying after', wait, 'ms', err);
          // small sleep
          await new Promise((r) => setTimeout(r, wait));
        }
      }
      throw lastErr;
    }

    try {
      const res = await callWithRetries(3, 300);

      // On success, reconcile authoritative server response if present
      if (Array.isArray(res?.player_hand)) {
        setMyHand(normalizeCards(res.player_hand).slice(0, HAND_TARGET));
      } else if (res?.taken_card) {
        // server returned the concrete taken card; replace the optimistic one if ids differ
        setMyHand((prev) => {
          const rest = (prev || []).slice(0, HAND_TARGET).filter((c) => c !== optimisticCard);
          const appended = normalizeCards([res.taken_card]);
          return [...rest, ...appended].slice(0, HAND_TARGET);
        });
      } else {
        // No authoritative hand: keep optimistic but refresh as safety
        await loadCards().catch(() => {});
      }

      const draftArr = Array.isArray(res?.draft)
        ? res.draft
        : Array.isArray(res?.draft_cards)
        ? res.draft_cards
        : Array.isArray(res?.top_cards)
        ? res.top_cards
        : null;

      if (Array.isArray(draftArr)) {
        setDraftCards(normalizeCards(draftArr));
      } else {
        // If backend repopulates draft, load authoritative state
        await loadDraftCards().catch(() => {});
      }

      if (typeof res?.remaining_deck === 'number') setDeckRemainingLS(gameId, res.remaining_deck);

      // change phase on server; refresh local turn info
      await refreshTurnInfo();
      await refreshDecksCount();

      return res;
    } catch (err) {
      console.error('Error al tomar carta del draft (optimistic):', err);
      const status = err?.status || (err?.data && err.data.status) || null;
      // If server responds 404 (endpoint missing) do NOT revert optimistic UI — keep local change and warn user
      if (status === 404 || String(err?.message || '').toLowerCase().includes('not found')) {
        setDraftError('Advertencia: servidor no persistió la acción (404). Se aplicó localmente, se intentará sincronizar en segundo plano.');
        // schedule a background reconciliation attempt (don't block UI)
        setTimeout(async () => {
          try {
            await loadCards();
            await loadDraftCards();
            await refreshDecksCount();
          } catch (e) {
            console.warn('Background resync failed', e);
          }
        }, 2000);
        return err;
      }

      // For other errors, revert optimistic changes and try a sync
      setDraftCards(prevDraft);
      setMyHand(prevHand);
      setDraftError(err?.message || 'Error al tomar carta del draft');
      try {
        await loadCards();
        await loadDraftCards();
        await refreshDecksCount();
      } catch (e) {
        // ignore
      }
      throw err;
    } finally {
      setDraftLoading(false);
    }
  }

  async function onDescartar(serverIds) {
    if (finished) return setError("Partida finalizada.");
    if (!isMyTurn) return setError("No es tu turno para descartar cartas.");

    let ids = serverIds;
    if (!ids || !ids.length) {
      ids = selected
        .map((uid) => myHand.find((c) => c.id === uid))
        .filter((c) => c?.fromServer)
        .map((c) => String(c.serverId));
    }
    if (!ids?.length) return setError("Seleccioná al menos una carta válida.");

    setLoading(true);
    setError("");
    try {
      await ensureGameStarted();
      await handService.discard({ gameId, playerId, card_ids: ids });
      await loadCards(true); // Limpiar selección después de descartar
      await refreshDecksCount();
      await refreshTurnInfo();
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  async function onJugarSet(selectedCards) {
    if (!selectedCards?.length) {
      setError("Seleccioná al menos una carta para jugar el set.");
      return;
    }

    try {
      const response = await gameService.playSet({
        game_id: gameId,
        player_id: playerId,
        card_ids: selectedCards,
      });

      console.log("✅ Set jugado correctamente:", response);
      await loadCards(true); // Limpiar selección después de jugar set
      await refreshTurnInfo();
      await refreshDecksCount();

      setMesaSets((prev) => [
        ...prev,
        {
          playerId,
          playerName: currentPlayerName,
          cards: normalizeCards(selectedCards),
        },
      ]);

      await refreshPlayedSets();
    } catch (err) {
      console.error("❌ Error al jugar set:", err);
      setError(err?.message || "Error al jugar set.");
    }
  }

  async function onStealSet(targetPlayerId, setIndex) {
    if (finished) return setError("Partida finalizada.");
    if (!isMyTurn) return setError("No es tu turno para robar sets.");

    setLoading(true);
    setError("");
    try {
      const response = await gameService.stealSet({
        game_id: gameId,
        player_id: playerId,
        target_player_id: targetPlayerId,
        set_index: setIndex,
      });

      console.log("✅ Set robado correctamente:", response);

      await showPlaySetModal(); // no necesitamos su valor en este flujo

      if (response.played_sets) {
        setPlayedSets(response.played_sets);
        setPlayedSetsGrouped(groupByPlayer(response.played_sets));
      }
      if (response.player_hand) {
        setMyHand(normalizeCards(response.player_hand).slice(0, HAND_TARGET));
      }

      await refreshTurnInfo();
      await refreshDecksCount();

      return response;
    } catch (err) {
      console.error("❌ Error al robar set:", err);
      setError(err?.message || "Error al robar set.");
      throw err;
    } finally {
      setLoading(false);
    }
  }

function showCardPickerModal(hand = []) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.style.cssText = `
      position: fixed; inset: 0; width: 100%; height: 100%;
      background: rgba(0,0,0,0.8); display: flex; align-items: center;
      justify-content: center; z-index: 10001;
    `;

    const modal = document.createElement("div");
    modal.style.cssText = `
      background: #2b0a0a; color: white; padding: 22px; border-radius: 12px;
      border: 2px solid #8b0000; width: min(560px, 92vw); max-height: 80vh;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5); overflow: auto;
    `;

    const title = document.createElement("h3");
    title.textContent = "Elegí una carta de tu mano";
    title.style.cssText = `margin: 0 0 14px 0; color: #f0eade; font-size: 1.3rem;`;

    const grid = document.createElement("div");
    grid.style.cssText = `
      display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
      gap: 10px; margin-bottom: 16px;
    `;

    const onlyServerCards = (Array.isArray(hand) ? hand : []).filter(c => c?.fromServer);

    if (onlyServerCards.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = "No tenés cartas elegibles en la mano.";
      empty.style.cssText = `opacity: .9`;
      modal.appendChild(title);
      modal.appendChild(empty);
    } else {
      modal.appendChild(title);

      onlyServerCards.forEach((c, i) => {
        const btn = document.createElement("button");
        
        btn.type = "button";
        btn.style.cssText = `
          display:flex; align-items:center; justify-content:center;
          padding: 14px; border-radius: 10px; cursor:pointer;
          border: 1px solid #6b1111; background:#3b0e0e; color:#fff;
          font-weight:600; transition: transform .07s ease;
        `;
        
        btn.onmouseover = () => (btn.style.transform = "scale(1.02)");
        btn.onmouseout  = () => (btn.style.transform = "scale(1.00)");
        btn.onclick = () => {
          document.body.removeChild(overlay);
          resolve(String(c.serverId)); // devolvemos el serverId
        };
        
        btn.textContent = String(c.t ?? c.label ?? c.serverId ?? `Carta ${i+1}`);
        grid.appendChild(btn);
      });

      modal.appendChild(grid);
    }

    const footer = document.createElement("div");
    footer.style.cssText = `display:flex; justify-content:flex-end; gap:10px;`;

    const cancel = document.createElement("button");
    cancel.textContent = "Cancelar";
    cancel.style.cssText = `
      padding: 10px 16px; background:#6c757d; color:#fff; border:none;
      border-radius: 8px; cursor:pointer; font-weight:600;
    `;
    cancel.onclick = () => { document.body.removeChild(overlay); resolve(null); };

    footer.appendChild(cancel);
    modal.appendChild(footer);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    overlay.onclick = (e) => {
      if (e.target === overlay) { document.body.removeChild(overlay); resolve(null); }
    };
  });
}


  function showPlaySetModal() {
    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.style.cssText = `
        position: fixed; inset: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.8); display: flex; align-items: center;
        justify-content: center; z-index: 10000;
      `;

      const modal = document.createElement("div");
      modal.style.cssText = `
        background: #2b0a0a; color: white; padding: 30px; border-radius: 12px;
        border: 2px solid #8b0000; max-width: 500px; text-align: center;
        box-shadow: 0 10px 30px rgba(0,0,0,0.5);
      `;

      const title = document.createElement("h3");
      title.textContent = "Set Robado Exitosamente";
      title.style.cssText = `margin: 0 0 16px 0; color: #f0eade; font-size: 1.5rem;`;

      const message = document.createElement("p");
      message.textContent = "¿Quieres jugar este set inmediatamente o agregarlo a tu lista de sets?";
      message.style.cssText = `margin: 0 0 24px 0; line-height: 1.5; font-size: 1.1rem;`;

      const buttonContainer = document.createElement("div");
      buttonContainer.style.cssText = `display: flex; gap: 16px; justify-content: center;`;

      const playButton = document.createElement("button");
      playButton.textContent = "Jugar Inmediatamente";
      playButton.style.cssText = `
        padding: 12px 24px; background: #28a745; color: white; border: none;
        border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 1rem; transition: all .2s;
      `;
      playButton.onmouseover = () => (playButton.style.background = "#218838");
      playButton.onmouseout = () => (playButton.style.background = "#28a745");
      playButton.onclick = () => {
        document.body.removeChild(overlay);
        resolve(true);
      };

      const addButton = document.createElement("button");
      addButton.textContent = "Agregar a Mi Lista";
      addButton.style.cssText = `
        padding: 12px 24px; background: #6c757d; color: white; border: none;
        border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 1rem; transition: all .2s;
      `;
      addButton.onmouseover = () => (addButton.style.background = "#5a6268");
      addButton.onmouseout = () => (addButton.style.background = "#6c757d");
      addButton.onclick = () => {
        document.body.removeChild(overlay);
        resolve(false);
      };

      buttonContainer.appendChild(playButton);
      buttonContainer.appendChild(addButton);
      modal.appendChild(title);
      modal.appendChild(message);
      modal.appendChild(buttonContainer);
      overlay.appendChild(modal);
      document.body.appendChild(overlay);

      overlay.onclick = (e) => {
        if (e.target === overlay) {
          document.body.removeChild(overlay);
          resolve(false);
        }
      };
    });
  }

  // ===============================
  // 🧮 groupByPlayer
  // ===============================
  function groupByPlayer(list) {
    const rows = (list ?? []).map((s, i) => ({
      id: s.id ?? s.set_id ?? `set_${i}`,
      playerName: s.player_name ?? s.playerName ?? s.player ?? `Jugador ${s.player_id ?? "?"}`,
      player_id: s.player_id,
      createdAt: s.created_at ?? s.timestamp ?? null,
      cards: Array.isArray(s.cards ?? s.cartas) ? (s.cards ?? s.cartas) : [],
      stolen: s.stolen || false,
      stolen_from_name: s.stolen_from_name || null,
      stolen_by_name: s.stolen_by_name || null,
      stolen_from_me: s.stolen_from_me || false,
      is_stolen_notification: s.is_stolen_notification || false,
      stolen_at: s.stolen_at || null,
    }));

    const byPlayer = new Map();
    for (const r of rows) {
      const k = r.playerName || "Jugador";
      if (!byPlayer.has(k)) byPlayer.set(k, []);
      byPlayer.get(k).push(r);
    }
    return Array.from(byPlayer.entries());
  }

  // ===============================
  // 🔄 Cargar sets jugados (memo)
  // ===============================
  const refreshPlayedSets = useCallback(async () => {
    if (!gameId) return;
    setPlayedSetsLoading(true);
    setPlayedSetsError(null);
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}/game/${gameId}/sets`, {
        headers: { "X-Player-Id": playerId ? String(playerId) : "" },
      });
      const text = await res.text();
      const parsed = text ? JSON.parse(text) : [];
      if (!res.ok) throw new Error(parsed?.detail || `${res.status} ${res.statusText}`);

      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.played_sets)
        ? parsed.played_sets
        : [];

      setPlayedSets(arr);
      setPlayedSetsGrouped(groupByPlayer(arr));
      setMesaSets(arr.map((set) => ({ ...set, cards: normalizeCards(set.cards) })));
    } catch (e) {
      setPlayedSets([]);
      setPlayedSetsGrouped([]);
      setMesaSets([]);
      setPlayedSetsError(e?.message || "Error al cargar sets.");
    } finally {
      setPlayedSetsLoading(false);
    }
  }, [gameId, playerId]);

  // ===============================
  // ➕ Agregar carta a set
  // ===============================
  async function onAddCardSet({ setId, effect_target_player_id, effect_secret_index }) {
  try {
    if (!setId) throw new Error("No se pudo identificar el set destino.");

    // 1) Elegir carta con modal
    const chosenCardId = await showCardPickerModal(myHand);
    if (!chosenCardId) return; // cancelado por el usuario

    // 2) Calcular índice de set (global) como venías haciendo
    let targetIndex = Number(String(setId).split("_")[1]);
    if (!Number.isFinite(targetIndex)) {
      const idx = (playedSets ?? []).findIndex(
        (s, i) => String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
      );
      if (idx < 0) throw new Error("No se encontró el índice del set destino.");
      targetIndex = idx;
    }

    // 3) Llamar backend (asegurando strings y parámetros de efecto)
    const requestBody = {
      game_id: gameId,
      player_id: playerId,
      card_ids: [String(chosenCardId)],
      target_set_index: targetIndex,
    };
    
    // Agregar parámetros de efecto si están presentes
    if (effect_target_player_id !== undefined && effect_secret_index !== undefined) {
      requestBody.effect_target_player_id = Number(effect_target_player_id);
      requestBody.effect_secret_index = Number(effect_secret_index);
    }
    
    const res = await gameService.AddCartToSet(requestBody);

    // 4) Refrescar mano y estados (igual que antes)
    await loadCards();

    setMesaSets((prev) =>
      prev.map((s, i) =>
        String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
          ? { ...s, cards: [...(s.cards || []), { t: chosenCardId }] }
          : s
      )
    );

    setPlayedSets((prev) =>
      prev.map((s, i) =>
        String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
          ? { ...s, cards: [...(s.cards || []), { t: chosenCardId }] }
          : s
      )
    );

    setPlayedSetsGrouped((prev) =>
      groupByPlayer(
        prev.flatMap(([, sets]) =>
          sets.map((s, i) =>
            String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
              ? { ...s, cards: [...(s.cards || []), { t: chosenCardId }] }
              : s
          )
        )
      )
    );

    return res;
  } catch (err) {
    console.error("Error al agregar carta al set :", err);
    setError(err.message || "No se pudo agregar la carta al set.");
  }
}

  // ➕ Agregar carta específica a set (sin modal)
  // ===============================
  async function addSpecificCardToSet({ setId, cardServerId, effect_target_player_id, effect_secret_index }) {
    try {
      console.log("🔧 addSpecificCardToSet called with:", { setId, cardServerId, effect_target_player_id, effect_secret_index });
      
      if (!setId) throw new Error("No se pudo identificar el set destino.");
      if (!cardServerId) throw new Error("No se especificó la carta a agregar.");

      // 1) Calcular índice de set (global)
      let targetIndex = Number(String(setId).split("_")[1]);
      if (!Number.isFinite(targetIndex)) {
        const idx = (playedSets ?? []).findIndex(
          (s, i) => String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
        );
        if (idx < 0) throw new Error("No se encontró el índice del set destino.");
        targetIndex = idx;
      }

      console.log("📊 Target set index:", targetIndex);

      // 2) Preparar request body
      
      const requestBody = {
        game_id: gameId,
        player_id: Number(playerId), // Forzar a número
        card_ids: [String(cardServerId)],
        target_set_index: targetIndex,
      };
      
      // Agregar parámetros de efecto si están presentes
      if (effect_target_player_id !== undefined && effect_secret_index !== undefined) {
        requestBody.effect_target_player_id = effect_target_player_id;
        requestBody.effect_secret_index = effect_secret_index;
      }
      
      console.log("📤 Request body:", requestBody);
      
      // 3) Llamar backend
      const res = await gameService.AddCartToSet(requestBody);
      
      console.log("✅ Backend response:", res);


      // 4) Refrescar estados
      await loadCards(true); // Limpiar selección después de agregar carta al set

      setMesaSets((prev) =>
        prev.map((s, i) =>
          String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
            ? { ...s, cards: [...(s.cards || []), { t: cardServerId }] }
            : s
        )
      );

      setPlayedSets((prev) =>
        prev.map((s, i) =>
          String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
            ? { ...s, cards: [...(s.cards || []), { t: cardServerId }] }
            : s
        )
      );

      setPlayedSetsGrouped((prev) =>
        groupByPlayer(
          prev.flatMap(([, sets]) =>
            sets.map((s, i) =>
              String(s.id ?? s.set_id ?? `set_${i}`) === String(setId)
                ? { ...s, cards: [...(s.cards || []), { t: cardServerId }] }
                : s
            )
          )
        )
      );

      return res;
    } catch (err) {
      console.error("Error al agregar carta específica al set:", err);
      throw err; // Re-throw para que Mesa.jsx pueda manejarlo
    }
  }

  const selectedEventCard = useMemo(() => {
    console.log("--- 🔍 Recalculando selectedEventCard ---");
    console.log("Estado eventToPlay:", eventToPlay);
    console.log("IDs seleccionados:", selected);

    if (eventToPlay) {
      console.log("-> Devuelve 'eventToPlay'");
      return eventToPlay;
    }

    if (selected.length !== 1) {
      console.log("-> Devuelve null (selected.length no es 1)");
      return null;
    }

    const card = myHand.find((c) => c.id === selected[0]);
    console.log("Carta encontrada en mano:", card);

    if (!card) {
      console.log("-> Devuelve null (carta no encontrada en mano)");
      return null;
    }

    // IMPORTANTE: Revisa que los nombres aquí sean EXACTOS
    const eventNames = [
      "Card Trade",
      "Card trade", // Variante con minúscula para compatibilidad
      "Another victim",
      "Look into the ashes",
      "Dead card folly",
      "Early train to Paddington",
      "Delay the murderer's escape!",
      "Cards off the table",
      "And then there was one more...",
      "Point your Suspicions",
      // ... (añade CUALQUIER otra carta de evento)
    ];

    if (eventNames.includes(card.t)) {
      console.log(`-> DEVUELVE CARTA DE EVENTO: '${card.t}'`);
      return card;
    }

    console.log(`-> Devuelve null (Carta '${card.t}' NO es un evento conocido)`);
    return null;
  }, [selected, myHand, eventToPlay]);

  const computedDisableJugarEvent = useMemo(() => {
    console.log("--- 🚫 Recalculando botón Jugar Evento ---");
    
    if (loading) {
      console.log("-> Deshabilitado por: loading=true");
      return true;
    }

    console.log("Valor de selectedEventCard:", selectedEventCard);
    if (!selectedEventCard) {
      console.log("-> Deshabilitado por: !selectedEventCard");
      return true;
    }
    
    const cardName = selectedEventCard.t;
    console.log("Nombre de la carta:", cardName);

    // Lógica para cartas que necesitan un oponente
    if (cardName === "Card Trade" || cardName === "Card trade" || cardName === "Another Victim") {
      console.log(`Es '${cardName}', necesita oponente.`);
      console.log("Valor de selectedOpponentId:", selectedOpponentId);
      
      if (!selectedOpponentId) {
        console.log("-> Deshabilitado por: !selectedOpponentId");
        return true;
      }
    }
    
    // ... (aquí puedes añadir más 'else if' para otras cartas)

    console.log("✅ -> HABILITADO");
    return false; // Si pasó todo, se habilita

  }, [selectedEventCard, selectedOpponentId, loading, eventToPlay]);





  // JUGAR CARTA DE EVENTO
  // Estado para controlar el modal de descarte en modo pick
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [pendingDiscardCard, setPendingDiscardCard] = useState(false);

  // Estado para controlar "And then there was one more..."
  const [pendingOneMoreSecretCard, setPendingOneMoreSecretCard] = useState(null);

  // Estado para controlar el modal de "Cards off the table"
  const [showCardsOffTheTableModal, setShowCardsOffTheTableModal] = useState(false);
  const [pendingCardsOffTheTableCard, setPendingCardsOffTheTableCard] = useState(null);


  async function onJugarEvent(extraDataParam = null) {
    console.log("🎴🎴🎴 onJugarEvent llamado, extraDataParam:", extraDataParam);
    console.log("🎴 selected:", selected);
    console.log("🎴 myHand:", myHand);

    const card = extraDataParam
      ? eventToPlay
      : myHand.find(c => c.id === selected[0]);

    console.log("🎴 Carta encontrada:", card);

    if (!card) {
      if (!extraDataParam) setError("Debes seleccionar una carta.");
      else setError("Error de evento: no se encontró la carta guardada.");
      return;
    }

    if (extraDataParam === null && selected.length !== 1) {
      setError("Debes seleccionar exactamente UNA carta.");
      return;
    }

    let cardName = card.t;
    const normalizedCardName = (cardName || "").toLowerCase().replace(/\s+/g, " ").trim();
    console.log("[onJugarEvent] card.t:", card.t, "| normalizado:", normalizedCardName);

    // Si es la carta especial "Look into the ashes", mostrar el modal de descarte en modo pick
    if (normalizedCardName === "look into the ashes") {
      setPendingDiscardCard({ card });
      setShowDiscardModal(true);
      return;
    }

    // Si es "And then there was one more...", necesita selección de secreto + jugador
    if (normalizedCardName === "and then there was one more...") {
      console.log("🎴 Detectada carta 'And then there was one more...', estableciendo pendingOneMoreSecretCard", card);
      setPendingOneMoreSecretCard(card);
      return;
    }

    // Si es "Cards off the table", mostrar modal de selección de oponente
    if (normalizedCardName === "cards off the table") {
      setPendingCardsOffTheTableCard(card);
      setShowCardsOffTheTableModal(true);
      return;
    }

    // Si es "Dead card folly", guardar para pedir dirección después
    if (extraDataParam === null && card.t === "Dead card folly") {
      setEventToPlay(card);
      return;
    }

    // Esto es "Card trade"
    if (cardName === "Card trade") {
      cardName = "Card Trade";
    }

    if (cardName === "Card Trade" && extraDataParam === null) {
      if (!selectedOpponentId) {
        setError("Selecciona un oponente para 'Card Trade'.");
        return;
      }

      // 1. Pedir la CARTA PROPIA que se quiere dar
      const ownCardIndexInput = prompt(
        `Escribe el índice de la carta de TU mano que quieres intercambiar (0 a ${
          myHand.length - 1
        }):`
      );
      const ownCardIndex = parseInt(ownCardIndexInput, 10);

      if (isNaN(ownCardIndex) || ownCardIndex < 0 || ownCardIndex >= myHand.length) {
        alert("Índice de carta propia inválido.");
        return;
      }

      // 2. Pedir el ÍNDICE DEL OPONENTE (a ciegas)
      const targetCardIndexInput = prompt(
        `Escribe el índice de la carta del OPONENTE que quieres tomar (0, 1, 2...):`
      );
      const targetCardIndex = parseInt(targetCardIndexInput, 10);

      if (isNaN(targetCardIndex) || targetCardIndex < 0) {
        alert("Índice de carta objetivo inválido.");
        return;
      }

      extraDataParam = {
        target_player_id: selectedOpponentId,
        player_card_index: ownCardIndex,
        target_player_card_index: targetCardIndex, 
      };
    }

    // Early train to paddington y Delay the murderer's escape: refrescar todo el estado
    console.log("🚂 Verificando Early train:", cardName, "===", "Early train to Paddington", "?", cardName === "Early train to Paddington");
    if (cardName === "Early train to Paddington" || cardName === "Delay the murderer's escape!") {
      console.log("✅ Entrando en bloque de Early train to Paddington");
      setLoading(true);
      setError("");
      setEventToPlay(null);
      try {
        console.log("📞 Llamando a playEventCard...");
        await gameService.playEventCard({
          gameId: gameId,
          playerId: playerId,
          cardName: cardName,
          extraData: {}
        });
        console.log("✅ playEventCard completado");
        await loadCards(true); // Limpiar selección después de jugar evento
        await refreshDecksCount();
        await refreshPlayedSets();
        await refreshTurnInfo(); // Actualizar info del turno
        setSelected([]);
        setDiscardVersion(v => v + 1); // Forzar actualización de la pila de descarte
        loadCards(true); // Limpiar selección después de jugar evento
      } catch (error) {
        console.error("❌ Error en playEventCard:", error);
        setError(error.message || "Error al jugar la carta.");
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    setError("");
    setEventToPlay(null);

    try {
      const data = extraDataParam || {};
      const response = await gameService.playEventCard({
        playerId: playerId,
        gameId: gameId,
        cardName: cardName,
        extraData: data
      });

      // Recargar estado después de jugar el evento
      await loadCards();
      await refreshPlayedSets();
      await refreshTurnInfo(); // Actualizar info del turno (cartas_por_levantar, fase, etc.)

      const phase = response?.effect_applied?.phase;
      if (phase !== 'selection' && phase !== 'selecting_cards') {
        setSelected([]);
        setSelectedOpponentId(null);
        await loadCards(true); // Limpiar selección después de jugar evento
      }
    } catch (error) {
      setError(error.message || "Error al jugar la carta.");
    } finally {
      setLoading(false);
    }
  }

  // Handler para cuando el usuario elige una carta del descarte en el modal
  async function handlePickDiscardCard(cardServerId) {
    if (!pendingDiscardCard || !cardServerId) return;
    setLoading(true);
    setError("");
    try {
      // Usar solo playEventCard con extra_data.card_selection
      await gameService.playEventCard({
        gameId,
        playerId,
        cardName: pendingDiscardCard.card.t,
        extraData: { card_selection: cardServerId },
      });
      await loadCards(true); // Limpiar selección después de tomar del descarte
      await refreshPlayedSets();
      await refreshTurnInfo(); // Actualizar info del turno
      setSelected([]);
      setShowDiscardModal(false);
    } catch (err) {
      setError(err?.message || "Error al tomar carta del descarte");
    } finally {
      setLoading(false);
      setPendingDiscardCard(false);
    }
  }

  // Handler para "And then there was one more..."
  async function handleOneMoreSecret(secretCard, targetPlayerId, originPlayerId, secretIndex) {
    if (!pendingOneMoreSecretCard || !secretCard || !targetPlayerId || !originPlayerId) {
      console.warn("⚠️ Faltan parámetros para 'And then there was one more':", {
        hasPendingCard: !!pendingOneMoreSecretCard,
        hasSecretCard: !!secretCard,
        hasTargetPlayerId: !!targetPlayerId,
        hasOriginPlayerId: !!originPlayerId,
      });
      return;
    }
    
    setLoading(true);
    setError("");
    try {
      console.log("🎴 Jugando 'And then there was one more...' con:", {
        cardName: pendingOneMoreSecretCard.t,
        secretCard,
        originPlayerId,
        targetPlayerId,
        secretIndex
      });

      const response = await gameService.playEventCard({
        gameId,
        playerId,
        cardName: pendingOneMoreSecretCard.t,
        extraData: { 
          secret_card: secretCard, 
          source_player_id: Number(originPlayerId),  // ← CORREGIDO: backend espera source_player_id
          target_player_id: Number(targetPlayerId),
          secret_index: Number(secretIndex)
        },
      });

      console.log("✅ Respuesta del backend:", response);

      await loadCards(true); // Limpiar selección
      await refreshPlayedSets();
      await loadSecrets(); // Actualizar secretos
      await refreshTurnInfo(); // Actualizar info del turno (incluyendo cartas_por_levantar)

      // Forzar recarga de todos los secretos con índices revelados
      loadedSecretsRef.current = false;

      setSelected([]);
      setPendingOneMoreSecretCard(null);

      console.log("🔄 Secretos actualizados después de jugar carta");
    } catch (err) {
      console.error("❌ Error al jugar 'And then there was one more...':", err);
      setError(err?.message || "Error al ocultar el secreto");
    } finally {
      setLoading(false);
    }
  }

  // Handler para robar secreto revelado (reutiliza lógica de "And then there was one more...")
  async function handleStealRevealedSecret(secretCard, secretIndex, victimPlayerId) {
    if (!secretCard || secretIndex === undefined || !victimPlayerId) {
      console.warn("⚠️ Faltan parámetros para robar secreto:", {
        hasSecretCard: !!secretCard,
        hasSecretIndex: secretIndex !== undefined,
        hasVictimPlayerId: !!victimPlayerId,
      });
      return;
    }
    
    setLoading(true);
    setError("");
    
    try {
      console.log("🔍 Robando secreto revelado:", {
        secretCard,
        victimPlayerId,
        thiefPlayerId: playerId,
        secretIndex
      });

      // Enviar flag especial _is_steal_revealed para que el backend no valide carta en mano
      const response = await gameService.playEventCard({
        gameId,
        playerId,
        cardName: "And then there was one more...",
        extraData: { 
          secret_card: secretCard,
          source_player_id: Number(victimPlayerId),  // Quien TIENE el secreto
          target_player_id: Number(playerId),        // Quien lo RECIBE (tú)
          secret_index: Number(secretIndex),
          _is_steal_revealed: true  // Flag para backend: no validar carta en mano
        },
      });

      console.log("✅ Secreto robado exitosamente:", response);

      // Actualizar todos los estados
      await loadCards(true);
      await refreshPlayedSets();
      await loadSecrets();
      await refreshTurnInfo();

      // Forzar recarga de secretos
      loadedSecretsRef.current = false;

      setSelected([]);

      console.log("🔄 Secretos actualizados después de robar");
    } catch (err) {
      console.error("❌ Error al robar secreto revelado:", err);
      setError(err?.message || "Error al robar el secreto");
      throw err;
    } finally {
      setLoading(false);
    }
  }

  // ===============================
  // 🔁 Inicialización
  // ===============================
  const didInitRef = useRef(false);

  useEffect(() => {
  if (didInitRef.current) return;
  didInitRef.current = true;



  (async () => {
      console.log("🚀 Iniciando carga de useMesaGame, gameId:", gameId, "playerId:", playerId);
      if (!gameId) {
        setError("Falta gameId o playerId.");
        return;
      }
      await ensureGameStarted();
      const count = await loadCards();
      // No auto-reponer si la última carta jugada fue 'Early train to Paddington'
      const lastEvent = eventToPlay?.t || selectedCard?.t;
      if (AUTO_FILL_ON_ENTER && count < HAND_TARGET && lastEvent !== "Early train to Paddington") {
        await autoReponer(count);
      }
      console.log("📞 Llamando a refreshTurnInfo...");
      await refreshTurnInfo();
      console.log("✅ refreshTurnInfo completado");
      await refreshDecksCount();
      await loadDraftCards();
      await loadSecrets();
      await refreshPlayedSets();
    })();

    return () => clearDeckRemainingLS(gameId);
  }, [
    gameId,
    playerId,
    ensureGameStarted,
    loadCards,
    autoReponer,
    refreshTurnInfo,
    refreshDecksCount,
    loadDraftCards,
    loadSecrets,
    refreshPlayedSets,
  ]);
  
  // Carga inicial de sets y draft (solo una vez al inicio)
  useEffect(() => {
    if (!gameId) return;
    refreshPlayedSets();
    loadDraftCards();
  }, [gameId, refreshPlayedSets, loadDraftCards]);

  // Cargar secretos de todos los jugadores si soy asesino o cómplice
  // Solo se ejecuta cuando cambia myRole, no en cada render
  useEffect(() => {
    // Solo cargar una vez cuando se identifica el rol
    if (myRole === "murderer" || myRole === "accomplice") {
      console.log("🔍 Cargando secretos de todos los jugadores (rol detectado)");
    }
    // Intencionalmente sin dependencias adicionales para evitar re-cargas
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myRole]);


  // ===============================
  // ⏭️ Fin de turno
  // ===============================
  async function onEndTurn() {
    if (finished) return setError("Partida finalizada.");
    if (!isMyTurn) return setError("No es tu turno.");
    setLoading(true);
    setError("");
    try {
      await gameService.endTurn({ gameId, playerId });
      setShowTurnEnded(true);
      setTimeout(() => setShowTurnEnded(false), 2500);
      await refreshTurnInfo();
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  // ===============================
  // 📤 Return del hook
  // ===============================
  return {
    state: {
      discardVersion,
      myHand,
      selected,
      setSelected,
      remainingDeck,
      finished,
      winner,
      currentPlayerName,
      draftSelected,
      isMyTurn,
      loading,
      error,
      mesaSets,
      draftCards,
      draftLoading,
      draftError,
      mySecrets,
      showTurnEnded,
      playedSets,
      playedSetsGrouped,
      playedSetsLoading,
      playedSetsError,
      disableJugarEvent: computedDisableJugarEvent,
      selectedOpponentId,
      opponents,
      eventToPlay,
      showDiscardModal,
      pendingDiscardCard,
      pendingOneMoreSecretCard,
      // Información de asesino y cómplice
      myRole,
      murdererInfo,
      accompliceInfo,
      allPlayersSecrets,
      // Exponer estados de la carta "Cards off the table"
      showCardsOffTheTableModal,
      pendingCardsOffTheTableCard,
    },
    actions: {
      onReponer,
      onDescartar,
      onJugarSet,
      onStealSet,
      takeDraftCard,
      onEndTurn,
      toggleDraftSelect,
      toggleSelected,
      refreshPlayedSets,
      refreshTurnInfo,
      onAddCardSet,
      addSpecificCardToSet, // Nueva función para agregar carta específica
      setDraftCards,
      loadDraftCards,
      loadAllPlayersSecrets,
      loadSecrets,
      loadCards, // Exportar loadCards para recargar la mano manualmente
      onJugarEvent,
      cancelEvent: () => {
        setEventToPlay(null);
        setSelected([]);
        setSelectedOpponentId(null);
      },
      setShowDiscardModal,
      handlePickDiscardCard,
      handleOneMoreSecret, // Nuevo
      handleStealRevealedSecret, // Nuevo - Robar secreto revelado
      setPendingOneMoreSecretCard, // Nuevo
      setSelectedOpponentId,
      // Exponer setters de estados internos
      setShowTurnEnded,
      setDiscardVersion,
      // Exponer handlers y setters de la carta "Cards off the table"
      setShowCardsOffTheTableModal,
      setPendingCardsOffTheTableCard,
      handleCardsOffTheTableConfirm,
    },
    helpers: { HAND_TARGET, normalizeCards },
  };
}
>>>>>>> Stashed changes
