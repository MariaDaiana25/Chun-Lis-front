// src/hooks/useMesaGame.js
import { useEffect, useRef, useState, useCallback } from "react";
import { handService, cardService, gameService } from "../services/apiService.js";
import API_CONFIG from "../config/api.js";

const HAND_TARGET = 6;
const POLL_MS = 2500;
const AUTO_FILL_ON_ENTER = true;

export function useMesaGame({ gameId, playerId }) {
  const [myHand, setMyHand] = useState([]);
  const [selected, setSelected] = useState([]);
  const [remainingDeck, setRemainingDeck] = useState(null);
  const [finished, setFinished] = useState(false);
  const [winner, setWinner] = useState(null);


  const [currentPlayerId, setCurrentPlayerId] = useState(null);
  const [currentPlayerName, setCurrentPlayerName] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [draftCards, setDraftCards] = useState([]);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState(null);

  // --- Secrets ---
  const [mySecrets, setMySecrets] = useState([]);

  // --- Mesa Sets ---
  const [mesaSets, setMesaSets] = useState([]);

  // --- Mensaje "¡Finalizaste tu turno!" ---
  const [showTurnEnded, setShowTurnEnded] = useState(false);

  const isMyTurn =
    currentPlayerId != null &&
    playerId != null &&
    String(currentPlayerId) === String(playerId);

  // ✅ displayTurnName sin lobby: /turns → (si soy yo) localStorage
  const displayTurnName =
    currentPlayerName || (isMyTurn ? (localStorage.getItem("player_name") || "") : "");

  // --- Helpers HTTP y normalización ---
  async function loadSecrets() {
    if (!gameId || !playerId) return;
    try {
      const res = await api(`/game/${encodeURIComponent(gameId)}/secretos?player_id=${playerId}`, { playerId });
      setMySecrets(res.secrets || []);
    } catch (e) {
      setMySecrets([]);
    }
  }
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

  const setDeckRemainingLS = useCallback((id, remaining) => {
    setRemainingDeck(remaining);
    localStorage.setItem(`deck_remaining_${id}`, String(remaining));
    window.dispatchEvent(new CustomEvent("deck:update", { detail: { gameId: id, remaining } }));
    if (typeof remaining === "number" && remaining <= 0) {
      setFinished(true);
      finishGameSafe().catch(() => { });
    }
  }, []);

  function clearDeckRemainingLS(id) {
    setRemainingDeck(null);
    setFinished(false);
    setWinner(null);
    localStorage.removeItem(`deck_remaining_${id}`);
    window.dispatchEvent(new CustomEvent("deck:update", { detail: { gameId: id, remaining: null } }));
  }

  const needToFull = Math.max(0, HAND_TARGET - myHand.length);
  const disableDraw = finished;
  const disableDiscard = finished;
  const disableEndTurn = !isMyTurn;

  const toggleSelect = useCallback((uid) => {
    setSelected((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));
  }, []);

  async function ensureGameStarted() {
    if (!gameId) return;
    const flagKey = `game_started_${gameId}`;
    if (localStorage.getItem(flagKey) === "true") return;
    try {
      await gameService.start({ game_id: String(gameId), host_id: Number(playerId) });
      localStorage.setItem(flagKey, "true");
    } catch (err) {
      const msg = (err?.message || "").toLowerCase();
      if (msg.includes("ya ha") || msg.includes("ya está") || msg.includes("started") || msg.includes("already")) {
        localStorage.setItem(flagKey, "true");
      } else {
        console.warn("Error al iniciar partida:", err.message || err);
      }
    }
  }

  async function refreshTurnInfo() {
    if (!gameId) return;
    try {
      const info = await api(`/game/${encodeURIComponent(gameId)}/turns`, { playerId });
      setCurrentPlayerId(info.current_player_id);
      setCurrentPlayerName(info.current_player_name);
    } catch { }
  }

  async function refreshDecksCount() {
    if (!gameId) return;
    try {
      const d = await api(`/game/${encodeURIComponent(gameId)}/decks`, { playerId });
      setDeckRemainingLS(gameId, d.regular_deck_count);
    } catch { }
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
      try { await ensureGameStarted(); } catch { }
      const res = await cardService.drawFromDeck({ gameId, playerId });
      const normalized = normalizeCards(res?.player_hand).slice(0, HAND_TARGET);
      setMyHand(normalized);
      len = normalized.length;
      if (typeof res?.remaining_deck === "number") setDeckRemainingLS(gameId, res.remaining_deck);
      if (len >= HAND_TARGET) break;
    }
  }

  // --- Draft (peek 3) - CONSUMIENDO API REAL - CARTAS FIJAS ---
  async function loadDraftCards() {
    if (!gameId || !Number.isFinite(playerId) || finished) return;
    
    setDraftLoading(true);
    setDraftError(null);
    try {
      // CONSUMIENDO LA RUTA REAL CORREGIDA
      const data = await api(`/game/${encodeURIComponent(gameId)}/deck/peek?player_id=${playerId}`, { 
        method: "GET",
        playerId 
      });
      
      // Normalizar las cartas recibidas del servidor
      const normalizedDraftCards = normalizeCards(data?.top_cards || []);
      setDraftCards(normalizedDraftCards);
      
    } catch (e) {
      console.error("Error cargando cartas del draft:", e);
      // Manejar errores específicos silenciosamente
      if (e.message?.includes("Partida no encontrada") || 
          e.message?.includes("no ha comenzado") ||
          e.message?.includes("mazo está vacío")) {
        setDraftCards([]); // No mostrar error, solo cartas vacías
      } else {
        setDraftError("No se pudieron cargar las cartas.");
      }
      setDraftCards([]);
    } finally {
      setDraftLoading(false);
    }
  }

  // --- Secrets ---
  async function loadSecrets() {
    if (!gameId || !Number.isFinite(playerId)) return;
    try {
      const secretsData = await api(`/game/${encodeURIComponent(gameId)}/secrets?player_id=${playerId}`, {
        method: "GET",
        playerId
      });
      setMySecrets(secretsData?.secrets || []);
    } catch (e) {
      console.error("Error cargando secrets:", e);
      setMySecrets([]);
    }
  }

  // --- Finish game / Winner ---
  async function finishGameSafe() {
    try {
      const res = await api(`/game/${encodeURIComponent(gameId)}/finish-game`, {
        method: "POST",
        playerId,
      });
      setWinner(res?.winner || null);
    } catch { }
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

  async function onJugarSet(serverIds) {
    if (finished) return setError("Partida finalizada.");
    if (!serverIds?.length) return setError("Seleccioná al menos una carta.");
    setLoading(true);
    setError("");
    try {
      await ensureGameStarted();
      // Aquí iría la lógica para jugar un set de cartas
      await loadCards();
      await refreshDecksCount();
      await refreshTurnInfo();
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  async function onEndTurn() {
    if (finished) return setError("Partida finalizada.");
    if (!isMyTurn) return setError("No es tu turno.");
    setLoading(true);
    setError("");
    try {
      await gameService.endTurn({ gameId, playerId });

      // Mostrar mensaje "¡Finalizaste tu turno!"
      setShowTurnEnded(true);
      setTimeout(() => setShowTurnEnded(false), 2500);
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
    if (selectedCards.length == 0) return;

    try {
      const response = await gameService.playSet({
        game_id: gameId,
        player_id: playerId,
        card_ids: selectedCards,
      });

      console.log("✅ Set jugado correctamente:", response);

      // Actualizá estado de mesa y mano después de jugar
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
      ]);
    } catch (error) {
      console.error("❌ Error al jugar set:", error);
      setError(error?.message || "Error al jugar set.");
    }
  }

  async function refreshMesa() {
    const res = await api(`/game/${encodeURIComponent(gameId)}/mesa`, { playerId });
    setMesaSets(res.sets || []);
  }
  // --- Inicialización y polling ---
  const didInitRef = useRef(false);
  const draftLoadedRef = useRef(false); // Nuevo ref para controlar carga única del draft

  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    (async () => {
      if (!gameId) {
        setError("Falta gameId o playerId.");
        console.warn("[init] IDs inválidos", { gameId, playerId });
        return;
      }
      await ensureGameStarted();
      const count = await loadCards();
      if (AUTO_FILL_ON_ENTER && count < HAND_TARGET) await autoReponer();
      await refreshTurnInfo();
      await refreshDecksCount();
      
      // SOLUCIÓN APLICADA AQUÍ (Líneas 245-250):
      // Cargar draft y secrets solo una vez al inicio
      if (!draftLoadedRef.current) {
        await loadDraftCards();
        await loadSecrets();
        draftLoadedRef.current = true;
      }
      await loadDraftCards();
      await loadSecrets();
    })();
    return () => clearDeckRemainingLS(gameId);
  }, [gameId, playerId]);

  useEffect(() => {
    if (!gameId) return;
    const id = setInterval(() => {
      refreshTurnInfo();
      refreshDecksCount();
      //refreshMesa();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [gameId, playerId]);

  return {
    state: {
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
      // SOLUCIÓN APLICADA AQUÍ (Líneas 275-281):
      // Draft + secrets + overlay turno
      mesaSets,
      // Draft + overlay turno
      draftCards,
      draftLoading,
      draftError,
      mySecrets,
      mesaSets,
      showTurnEnded,
      mySecrets,
    },
    // SOLUCIÓN APLICADA AQUÍ (Línea 284):
    actions: { onReponer, onDescartar, onJugarSet, onEndTurn },
    helpers: { HAND_TARGET },
  };
}
