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

  const [showTurnEnded, setShowTurnEnded] = useState(false);

  const isMyTurn =
    currentPlayerId != null &&
    playerId != null &&
    String(currentPlayerId) === String(playerId);

  // ✅ displayTurnName sin lobby: /turns → (si soy yo) localStorage
  const displayTurnName =
    currentPlayerName || (isMyTurn ? (localStorage.getItem("player_name") || "") : "");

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
      finishGameSafe().catch(() => {});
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
      const id   = info?.current_player_id ?? null;
      const name = info?.current_player_name ?? "";
      setCurrentPlayerId(id);
      setCurrentPlayerName(name || ""); // si no viene nombre, lo resolvemos en displayTurnName
    } catch (e) {
      console.warn("[turns] fallo:", e?.message || e);
    }
  }

  async function refreshDecksCount() {
    if (!gameId) return;
    try {
      const d = await api(`/game/${encodeURIComponent(gameId)}/decks`, { playerId });
      setDeckRemainingLS(gameId, d.regular_deck_count);
    } catch (e) {
      console.warn("[decks] fallo:", e?.message || e);
    }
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
      try { await ensureGameStarted(); } catch {}
      const res = await cardService.drawFromDeck({ gameId, playerId });
      const normalized = normalizeCards(res?.player_hand).slice(0, HAND_TARGET);
      setMyHand(normalized);
      len = normalized.length;
      if (typeof res?.remaining_deck === "number") setDeckRemainingLS(gameId, res.remaining_deck);
      if (len >= HAND_TARGET) break;
    }
  }

  async function loadDraftCards() {
    if (!gameId || finished) return;
    setDraftLoading(true);
    setDraftError(null);
    try {
      const mockDraftCards = [
        { id: "draft1", t: "Not So Fast!" },
        { id: "draft2", t: "Adriana Abaya" },
        { id: "draft3", t: "Mira Mapsi" },
      ];
      setDraftCards(normalizeCards(mockDraftCards));
    } catch (e) {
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
      setFinished(true);
    } catch (e) {
      console.warn("[finishGame] fallo:", e?.message || e);
    }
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
      await loadDraftCards();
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
      await loadDraftCards();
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
      setShowTurnEnded(true);
      setTimeout(() => setShowTurnEnded(false), 2500);
      await refreshTurnInfo();
      await loadDraftCards();
    } catch (e) {
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }

  const didInitRef = useRef(false);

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
      await loadDraftCards();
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
    if (gameId && !finished) {
      loadDraftCards();
    }
  }, [remainingDeck, gameId, finished]);

  return {
    state: {
      myHand, selected, setSelected,
      remainingDeck, finished, winner,
      currentPlayerName, isMyTurn, showTurnEnded,
      loading, error,
      displayTurnName, // ← sigue existiendo, pero ya no consulta lobby
    },
    actions: {
      onReponer,
      onDescartar,
      onEndTurn,
      toggleSelect,
    },
    helpers: {
      HAND_TARGET,
      needToFull,
      disableDraw,
      disableDiscard,
      disableEndTurn,
    },
  };
}
