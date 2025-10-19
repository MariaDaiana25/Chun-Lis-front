import { useEffect, useRef, useState, useCallback } from "react";
import { handService, cardService, gameService } from "../services/apiService.js";
import API_CONFIG from "../config/api.js";

const HAND_TARGET = 6;
const POLL_MS = 2500;
const AUTO_FILL_ON_ENTER = true;

export function useMesaGame({ gameId, playerId }) {
  // --- Estado principal ---
  const [myHand, setMyHand] = useState([]);
  const [selected, setSelected] = useState([]);
  const [remainingDeck, setRemainingDeck] = useState(null);
  const [finished, setFinished] = useState(false);
  const [winner, setWinner] = useState(null);
  const [mySecrets, setMySecrets] = useState([]); // secretos del jugador

  const [currentPlayerId, setCurrentPlayerId] = useState(null);
  const [currentPlayerName, setCurrentPlayerName] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [draftCards, setDraftCards] = useState([]);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState(null);
  const [draftSelected, setDraftSelected] = useState([]);

  const toggleDraftSelect = useCallback((key) => {
  setDraftSelected((prev) =>
    prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
  );
}, []);

  const [mesaSets, setMesaSets] = useState([]);
 

  const [showTurnEnded, setShowTurnEnded] = useState(false);

  const isMyTurn =
    currentPlayerId != null &&
    playerId != null &&
    String(currentPlayerId) === String(playerId);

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
  // 🔐 Secrets (multi-endpoint + fallback)
  // ===============================
  function secretsLSKey(gameId, playerId) {
    return `secrets_${gameId}_${playerId}`;
  }

  async function fetchSecretsBestEffort(gameId, playerId) {
    const base = API_CONFIG.BASE_URL;
    const paths = [
      `/game/${encodeURIComponent(gameId)}/secrets?player_id=${playerId}`,
      `/game/${encodeURIComponent(gameId)}/secretos?player_id=${playerId}`,
      `/game/${encodeURIComponent(gameId)}/secrets/${playerId}`,
      `/game/${encodeURIComponent(gameId)}/player/${playerId}/secrets`,
    ];

    for (const p of paths) {
      try {
        const res = await fetch(base + p, {
          headers: { "X-Player-Id": String(playerId) },
        });
        if (!res.ok) {
          if (res.status !== 404) throw new Error(`${res.status} ${res.statusText}`);
          continue;
        }
        const data = await res.json().catch(() => null);
        const arr = Array.isArray(data) ? data : (data?.secrets ?? null);
        if (Array.isArray(arr)) return arr;
      } catch (e) {
        if (e?.message && !/404/.test(e.message)) throw e;
      }
    }
    return null;
  }

async function loadSecrets() {
  if (!gameId || !Number.isFinite(playerId)) return;
  try {
    const url = `/game/${encodeURIComponent(gameId)}/secretos?player_id=${playerId}`;
    console.log("[loadSecrets] GET", url); // para verificar la ruta
    const data = await api(url, { method: "GET", playerId });

    // Acepta { secrets: [...] } o directamente [...]
    const arr = Array.isArray(data?.secrets) ? data.secrets
              : Array.isArray(data)          ? data
              : [];
    setMySecrets(arr);
  } catch (e) {
    console.error("Error cargando secrets:", e);
    setMySecrets(["S1", "S2", "S3"]); // fallback visual
  }
}

  // ===============================
  // ⚙️ Lógica de cartas / turnos
  // ===============================
  const setDeckRemainingLS = useCallback((id, remaining) => {
    setRemainingDeck(remaining);
    localStorage.setItem(`deck_remaining_${id}`, String(remaining));
    window.dispatchEvent(new CustomEvent("deck:update", { detail: { gameId: id, remaining } }));
    if (typeof remaining === "number" && remaining <= 0) {
      setFinished(true);
      finishGameSafe().catch(() => {});
    }
  }, []);

  function clearDeckRemainingLS(id) {
    setRemainingDeck(null);
    setFinished(false);
    setWinner(null);
    localStorage.removeItem(`deck_remaining_${id}`);
  }

  async function ensureGameStarted() {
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
  }

  async function refreshTurnInfo() {
    if (!gameId) return;
    try {
      const info = await api(`/game/${encodeURIComponent(gameId)}/turns`, { playerId });
      setCurrentPlayerId(info.current_player_id);
      setCurrentPlayerName(info.current_player_name);
    } catch {}
  }

  async function refreshDecksCount() {
    if (!gameId) return;
    try {
      const d = await api(`/game/${encodeURIComponent(gameId)}/decks`, { playerId });
      setDeckRemainingLS(gameId, d.regular_deck_count);
    } catch {}
  }

  async function loadCards() {
    if (!gameId) return 0;
    setLoading(true);
    setError("");
    try {
      const data = await handService.get(Number(playerId), String(gameId));
      const normalized = normalizeCards(data?.cards).slice(0, HAND_TARGET);
      setMyHand(normalized);
      setSelected([]);
      return normalized.length;
    } catch (e) {
      setError(e?.message || String(e));
      return 0;
    } finally {
      setLoading(false);
    }
  }

  async function autoReponer() {
    if (!gameId || finished) return;
    let safety = 20;
    let len = myHand.length;
    while (safety-- > 0 && len < HAND_TARGET && !finished) {
      try {
        await ensureGameStarted();
      } catch {}
      const res = await cardService.drawFromDeck({ gameId, playerId });
      const normalized = normalizeCards(res?.player_hand).slice(0, HAND_TARGET);
      setMyHand(normalized);
      len = normalized.length;
      if (typeof res?.remaining_deck === "number") setDeckRemainingLS(gameId, res.remaining_deck);
      if (len >= HAND_TARGET) break;
    }
  }

  async function loadDraftCards() {
    if (!gameId || !Number.isFinite(playerId) || finished) return;
    setDraftLoading(true);
    setDraftError(null);

    try {
      const url = `/game/get-deck-top?game_id=${encodeURIComponent(gameId)}&player_id=${playerId}`;
      console.log("[loadDraftCards] GET", url);
      const data = await api(url, { method: "GET", playerId });
      console.log("[draft API] data crudo:", data);

      // data.top_cards debería venir con las 3 cartas del tope
      if (Array.isArray(data?.top_cards) && data.top_cards.length > 0) {
        const normalizedDraftCards = normalizeCards(data?.top_cards || []);
        setDraftCards(normalizedDraftCards);
      } else {
        setDraftError("No se recibieron cartas del draft (top_cards vacío).");
        setDraftCards([]);
      }
    } catch (e) {
      console.error("Error cargando cartas del draft:", e);
      setDraftError("No se pudieron cargar las cartas del draft.");
      setDraftCards([]);
    } finally {
      setDraftLoading(false);
    }
  }

  async function finishGameSafe() {
    try {
      const res = await api(`/game/${encodeURIComponent(gameId)}/finish-game`, {
        method: "POST",
        playerId,
      });
      setWinner(res?.winner || null);
    } catch {}
  }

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
      await loadCards();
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
      await loadCards();
      await refreshTurnInfo();
      await refreshDecksCount();
      setMesaSets((prev) => [
        ...prev,
        {
          playerId,
          playerName: currentPlayerName,
          cards: normalizeCards(selectedCards),
        },
      ])
      await refreshPlayedSets();
    } catch (error) {
      console.error("❌ Error al jugar set:", error);
      setError(error?.message || "Error al jugar set.");
    }
  }

  // ===============================
  // 🎯 NUEVA FUNCIÓN: Robar Set
  // ===============================
  async function onStealSet(targetPlayerId, setIndex) {
    if (finished) return setError("Partida finalizada.");
    if (!isMyTurn) return setError("No es tu turno para robar sets.");

    // ✅ AGREGAR DEBUG DETALLADO AQUÍ
  console.log("🎯 DEBUG - onStealSet llamado con:");
  console.log("targetPlayerId:", targetPlayerId, "tipo:", typeof targetPlayerId);
  console.log("setIndex:", setIndex, "tipo:", typeof setIndex);
  console.log("playedSets:", playedSets);
  console.log("playedSetsGrouped:", playedSetsGrouped);

    setLoading(true);
    setError("");
    try {
      const response = await gameService.stealSet({
        game_id: gameId,
        player_id: playerId,
        target_player_id: targetPlayerId,
        set_index: setIndex
      });

      console.log("✅ Set robado correctamente:", response);
      
      // Mostrar modal para preguntar si quiere jugar el set inmediatamente
      const playImmediately = await showPlaySetModal();
      
      if (playImmediately) {
        // Si decide jugarlo inmediatamente, actualizar la mesa
        console.log("🎯 Jugador decidió jugar el set inmediatamente");
        // El set ya está transferido en el backend, solo actualizamos el estado
        if (response.played_sets) {
          setPlayedSets(response.played_sets);
          setPlayedSetsGrouped(groupByPlayer(response.played_sets));
        }
      } else {
        // Si no quiere jugarlo, solo actualizar la lista de sets
        console.log("📦 Jugador decidió agregar el set a su lista");
        if (response.played_sets) {
          setPlayedSets(response.played_sets);
          setPlayedSetsGrouped(groupByPlayer(response.played_sets));
        }
      }
      
      if (response.player_hand) {
        setMyHand(normalizeCards(response.player_hand).slice(0, HAND_TARGET));
      }

      await refreshTurnInfo();
      await refreshDecksCount();
      
      return response;
    } catch (error) {
      console.error("❌ Error al robar set:", error);
      setError(error?.message || "Error al robar set.");
      throw error;
    } finally {
      setLoading(false);
    }
  }

  // ===============================
  // 🎭 FUNCIÓN HELPER: Modal de decisión
  // ===============================
  function showPlaySetModal() {
    return new Promise((resolve) => {
      // Crear elementos del modal
      const overlay = document.createElement('div');
      overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.8);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
      `;

      const modal = document.createElement('div');
      modal.style.cssText = `
        background: #2b0a0a;
        color: white;
        padding: 30px;
        border-radius: 12px;
        border: 2px solid #8b0000;
        max-width: 500px;
        text-align: center;
        box-shadow: 0 10px 30px rgba(0,0,0,0.5);
      `;

      const title = document.createElement('h3');
      title.textContent = 'Set Robado Exitosamente';
      title.style.cssText = `
        margin: 0 0 16px 0;
        color: #f0eade;
        font-size: 1.5rem;
      `;

      const message = document.createElement('p');
      message.textContent = '¿Quieres jugar este set inmediatamente o agregarlo a tu lista de sets?';
      message.style.cssText = `
        margin: 0 0 24px 0;
        line-height: 1.5;
        font-size: 1.1rem;
      `;

      const buttonContainer = document.createElement('div');
      buttonContainer.style.cssText = `
        display: flex;
        gap: 16px;
        justify-content: center;
      `;

      const playButton = document.createElement('button');
      playButton.textContent = 'Jugar Inmediatamente';
      playButton.style.cssText = `
        padding: 12px 24px;
        background: #28a745;
        color: white;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        font-weight: 600;
        font-size: 1rem;
        transition: all 0.2s ease;
      `;
      playButton.onmouseover = () => playButton.style.background = '#218838';
      playButton.onmouseout = () => playButton.style.background = '#28a745';
      playButton.onclick = () => {
        document.body.removeChild(overlay);
        resolve(true);
      };

      const addButton = document.createElement('button');
      addButton.textContent = 'Agregar a Mi Lista';
      addButton.style.cssText = `
        padding: 12px 24px;
        background: #6c757d;
        color: white;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        font-weight: 600;
        font-size: 1rem;
        transition: all 0.2s ease;
      `;
      addButton.onmouseover = () => addButton.style.background = '#5a6268';
      addButton.onmouseout = () => addButton.style.background = '#6c757d';
      addButton.onclick = () => {
        document.body.removeChild(overlay);
        resolve(false);
      };

      // Ensamblar el modal
      buttonContainer.appendChild(playButton);
      buttonContainer.appendChild(addButton);
      modal.appendChild(title);
      modal.appendChild(message);
      modal.appendChild(buttonContainer);
      overlay.appendChild(modal);
      
      // Agregar al DOM
      document.body.appendChild(overlay);

      // Cerrar modal al hacer click fuera
      overlay.onclick = (e) => {
        if (e.target === overlay) {
          document.body.removeChild(overlay);
          resolve(false); // Por defecto, agregar a lista
        }
      };
    });
  }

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
  async function onAddCardSet({ setId, cardId }) {
    try {``
      const res = await gameService.AddCartToSet({ 
        game_id: gameId,
        player_id: playerId,
        card_ids: [cardId],
        target_set_index: Number(setId.split("_")[1]),
      });

      await loadCards();

      setMesaSets(prev =>
      prev.map(s =>
        s.id === setId || s.set_id === setId
          ? { ...s, cards: [...(s.cards || []), { t: cardId }] }
          : s
      )
    );

    setPlayedSets(prev => 
      prev.map(s =>
        s.id === setId || s.set_id === setId
          ? { ...s, cards: [...(s.cards || []), { t: cardId }] }
          : s
      )
    );

    setPlayedSetsGrouped(prev => groupByPlayer(
      prev.flatMap(([player, sets]) =>
        sets.map(s =>
          s.id === setId || s.set_id === setId
            ? { ...s, cards: [...(s.cards || []), { t: cardId }] }
            : s
        )
      )
    ));

      console.log("✅ Sets actualizados:", res);
      return res;
    } catch (err) {
      console.error("Error al agregar carta al set :", err);
      alert(`Error: ${err.message || "No se pudo agregar la carta."}`);
    }
  }
// Sets jugados
const [playedSets, setPlayedSets] = useState([]);             
const [playedSetsGrouped, setPlayedSetsGrouped] = useState([]); 
const [playedSetsLoading, setPlayedSetsLoading] = useState(false);
const [playedSetsError, setPlayedSetsError] = useState(null);

// ===============================
// 🎯 FUNCIÓN ACTUALIZADA: groupByPlayer con metadata de robo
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
    stolen_at: s.stolen_at || null
  }));
  const byPlayer = new Map();
  for (const r of rows) {
    const k = r.playerName || "Jugador";
    if (!byPlayer.has(k)) byPlayer.set(k, []);
    byPlayer.get(k).push(r);
  }
  // orden alfabético por nombre
  return [...byPlayer.entries()].sort(([a], [b]) => String(a).localeCompare(String(b), "es"));
}

async function refreshPlayedSets() {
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

    // Acepta array directo o { played_sets: [...] }
    const arr = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.played_sets)
      ? parsed.played_sets
      : [];

    setPlayedSets(arr);
    setPlayedSetsGrouped(groupByPlayer(arr));
    setMesaSets(arr);
  } catch (e) {
    setPlayedSets([]);
    setPlayedSetsGrouped([]);
    setMesaSets([]);
    setPlayedSetsError(e?.message || "Error al cargar sets.");
  } finally {
    setPlayedSetsLoading(false);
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
      if (!gameId) {
        setError("Falta gameId o playerId.");
        return;
      }
      await ensureGameStarted();
      const count = await loadCards();
      if (AUTO_FILL_ON_ENTER && count < HAND_TARGET) await autoReponer();
      await refreshTurnInfo();
      await refreshDecksCount();
      await loadDraftCards();
      await loadSecrets();
      await refreshPlayedSets();

    })();

    return () => clearDeckRemainingLS(gameId);
  }, [gameId, playerId]);

  useEffect(() => {
    if (!gameId) return;
    const id = setInterval(() => {
      refreshTurnInfo();
      refreshDecksCount();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [gameId, playerId]);

    useEffect(() => {
    if (!gameId) return;

    const SETS_POLL_MS = 5000;

    const id = setInterval(() => {
      refreshPlayedSets(); 
    }, SETS_POLL_MS);
    refreshPlayedSets();

    return () => clearInterval(id);
  }, [gameId, playerId]);

  // ===============================
  // 📤 Return del hook
  // ===============================
  return {
    state: {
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
    },
    actions: { 
      onReponer, 
      onDescartar, 
      onJugarSet, 
      onStealSet,
      onEndTurn,
      toggleDraftSelect,
      refreshPlayedSets,
    },
    actions: { onReponer, onDescartar, onJugarSet, onStealSet, onEndTurn,toggleDraftSelect,refreshPlayedSets, onAddCardSet},
    helpers: { HAND_TARGET },
  };
}
