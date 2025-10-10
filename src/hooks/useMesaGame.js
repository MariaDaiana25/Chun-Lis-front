// src/hooks/useMesaGame.js
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { handService, cardService, gameService } from "../services/apiService.js";
import API_CONFIG from "../config/api.js";

/* ============================================
   🔧 Config
   ============================================ */
const HAND_TARGET = 6;
const POLL_MS = 2500;
const AUTO_FILL_ON_ENTER = true;

/* ============================================
   🔹 Hook principal
   ============================================ */
export function useMesaGame({ gameId, playerId }) {
  // --- Estado principal ---
  const [myHand, setMyHand] = useState([]);
  const [selected, setSelected] = useState([]);
  const [remainingDeck, setRemainingDeck] = useState(null);
  const [finished, setFinished] = useState(false);
  const [winner, setWinner] = useState(null);

  const [currentPlayerId, setCurrentPlayerId] = useState(null);
  const [currentPlayerName, setCurrentPlayerName] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // --- Draft (peek 3 cartas) ---
  const [draftCards, setDraftCards] = useState([]);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState(null);

  // --- Mensaje “¡Finalizaste tu turno!” ---
  const [showTurnEnded, setShowTurnEnded] = useState(false);

  const isMyTurn = useMemo(
    () => Number(currentPlayerId) === Number(playerId),
    [currentPlayerId, playerId]
  );

  /* ===== Helpers HTTP y normalización ===== */
  async function api(path, { method = "GET", body, playerId } = {}) {
    const res = await fetch(`${API_CONFIG.BASE_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Player-Id": String(playerId ?? ""),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) throw new Error(data?.detail || `${res.status} ${res.statusText}`);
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

  // dispara evento global y persiste contador; si llega a 0, marca fin y dispara finishGameSafe
  const setDeckRemainingLS = useCallback((id, remaining) => {
    setRemainingDeck(remaining);
    localStorage.setItem(`deck_remaining_${id}`, String(remaining));
    window.dispatchEvent(new CustomEvent("deck:update", { detail: { gameId: id, remaining } }));
    if (typeof remaining === "number" && remaining <= 0) {
      // marcar y finalizar en backend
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

  /* ===== Derivados/flags para la UI ===== */
  const needToFull = Math.max(0, HAND_TARGET - myHand.length);
  const disableDraw = finished;
  const disableDiscard = finished;
  const disableEndTurn = !isMyTurn;

  const toggleSelect = useCallback((uid) => {
    setSelected((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));
  }, []);

  /* ===== Lógica principal ===== */
  async function ensureGameStarted() {
    if (!gameId) return;
    const flagKey = `game_started_${gameId}`;
    if (localStorage.getItem(flagKey) === "true") return;
    try {
      await gameService.start({ game_id: String(gameId), host_id: Number(playerId) });
      localStorage.setItem(flagKey, "true");
    } catch (err) {
      const msg = (err?.message || "").toLowerCase();
      if (
        msg.includes("ya ha") ||
        msg.includes("ya está") ||
        msg.includes("started") ||
        msg.includes("already")
      ) {
        localStorage.setItem(flagKey, "true");
      } else {
        console.warn("Error al iniciar partida:", err.message || err);
      }
    }
  }

  async function refreshTurnInfo() {
    try {
      const info = await api(`/game/${encodeURIComponent(gameId)}/turns`, { playerId });
      setCurrentPlayerId(info.current_player_id);
      setCurrentPlayerName(info.current_player_name);
    } catch {}
  }

  async function refreshDecksCount() {
    try {
      const d = await api(`/game/${encodeURIComponent(gameId)}/decks`, { playerId });
      setDeckRemainingLS(gameId, d.regular_deck_count);
    } catch {}
  }

  async function loadCards() {
    if (!gameId || !Number.isFinite(playerId)) return 0;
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
    if (!gameId || !Number.isFinite(playerId) || finished) return;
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

  // --- Draft (peek 3) ---
  async function loadDraftCards() {
    if (!gameId || !Number.isFinite(playerId) || finished) return;
    setDraftLoading(true);
    setDraftError(null);
    try {
      // TODO: reemplazar MOCK por endpoint real GET /game/{id}/deck/peek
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

  // --- Finish game / Winner ---
  async function finishGameSafe() {
    try {
      const res = await api(`/game/${encodeURIComponent(gameId)}/finish-game`, {
        method: "POST",
        playerId,
      });
      setWinner(res?.winner || null);
    } catch {}
  }

  // --- Acciones expuestas a la UI ---
  async function onReponer() {
    if (finished) return setError("Partida finalizada.");
    try {
      await ensureGameStarted();
      const res = await cardService.drawFromDeck({ gameId, playerId });
      setMyHand(normalizeCards(res?.player_hand).slice(0, HAND_TARGET));
      if (typeof res?.remaining_deck === "number") setDeckRemainingLS(gameId, res.remaining_deck);
      await refreshTurnInfo();
      await refreshDecksCount();
      await loadDraftCards(); // refrescamos el draft
    } catch (e) {
      setError(e?.message || String(e));
    }
  }

  // 🔴 Ahora soporta: si no pasan serverIds, usa selection local (como hacía la mesa completa)
  async function onDescartar(serverIds) {
    if (finished) return setError("Partida finalizada.");
    if (!isMyTurn) return setError("No es tu turno para descartar cartas.");

    // si no me pasan serverIds, los armo desde selected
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
      await loadDraftCards(); // opcional: refrescar draft tras descartar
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

      // Mostrar mensaje “¡Finalizaste tu turno!”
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

  // ✅ Fin de partida en backend y ganador
  async function finishGameSafe() {
    try {
      const res = await api(`/game/${encodeURIComponent(gameId)}/finish-game`, {
        method: "POST",
        playerId,
      });
      setWinner(res?.winner || null);
      setFinished(true);
    } catch {
      // swallow
    }
  }

  /* ===== Init y polling ===== */
  const didInitRef = useRef(false);
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    (async () => {
      if (!gameId || !Number.isFinite(playerId)) {
        setError("Falta gameId o playerId.");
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

  // Recargar draft si cambia el mazo
  useEffect(() => {
    if (gameId && playerId && !finished) {
      loadDraftCards();
    }
  }, [remainingDeck, gameId, playerId, finished]);

  return {
    state: {
      myHand, selected, setSelected,
      remainingDeck, finished, winner,
      currentPlayerName, isMyTurn,
      loading, error,
    },
    actions: {
      onReponer,
      onDescartar,
      onEndTurn,
      toggleSelect,
      // finishGameSafe // si quisieras exponerlo, pero en general no hace falta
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
