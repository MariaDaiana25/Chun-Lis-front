import React, { useEffect, useRef, useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import "../styles/mesa.css";
import { handService, cardService, gameService } from "../services/apiService.js";
import API_CONFIG from "../config/api.js";
import TableCenter from "../components/TableCenter.jsx";
import PlayerHand from "../components/PlayerHand.jsx";
import Card from "../components/Card.jsx";
import DraftView from "../components/DraftView.jsx";

const HAND_TARGET = 6;
const POLL_MS = 2500;
const AUTO_FILL_ON_ENTER = false;

const toText = (v) =>
  v == null ? "" : typeof v === "string" ? v : (v.message ?? v.detail ?? String(v));

async function apiGET(path, playerId) {
  const res = await fetch(`${API_CONFIG.BASE_URL}${path}`, {
    headers: { "X-Player-Id": String(playerId ?? "") },
  });
  if (!res.ok) throw new Error(await safeDetail(res));
  return res.json();
}

async function apiPOST(path, body, playerId) {
  const res = await fetch(`${API_CONFIG.BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Player-Id": String(playerId ?? ""),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(await safeDetail(res));
  try { return await res.json(); } catch { return null; }
}

async function safeDetail(res) {
  try { return (await res.json())?.detail || `${res.status} ${res.statusText}`; }
  catch { return `${res.status} ${res.statusText}`; }
}

export default function Mesa({ gameId: gameIdProp, playerId: playerIdProp }) {
  const { game_id: gUrl, player_id: pUrl, partidaId, jugadorId } = useParams();

  const firstFinite = (...vals) => {
    for (const v of vals) {
      const n = v == null ? NaN : Number(v);
      if (Number.isFinite(n)) return n;
    }
    return NaN;
  };

  const gameId =
    String(gameIdProp ?? gUrl ?? partidaId ?? localStorage.getItem("partida_id") ?? "") || "";

  const playerId = firstFinite(
    playerIdProp,
    pUrl,
    jugadorId,
    Number(localStorage.getItem("player_id"))
  );

  // Debug temporal para incógnito
  console.log("=== Mesa Debug ===");
  console.log("gameId:", gameId);
  console.log("playerId:", playerId);
  console.log("localStorage.getItem('partida_id'):", localStorage.getItem("partida_id"));
  console.log("localStorage.getItem('player_id'):", localStorage.getItem("player_id"));
  console.log("localStorage.getItem('player_name'):", localStorage.getItem("player_name"));
  console.log("==================");

  const storedMaxPlayers = Number(localStorage.getItem("maxPlayer"));
  const rivalsCount = Number.isFinite(storedMaxPlayers) ? storedMaxPlayers - 1 : 1;
  const K = Math.max(1, Math.min(rivalsCount, 5));

  const [myHand, setMyHand] = useState([]);
  const [selected, setSelected] = useState([]);
  const [mySecrets] = useState(["S1", "S2", "S3"]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [remainingDeck, setRemainingDeck] = useState(null);
  const [finished, setFinished] = useState(false);

  // NUEVOS ESTADOS PARA DRAFT
  const [draftCards, setDraftCards] = useState([]);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState(null);

  // Info de turno (solo informativa, no bloquea acciones en el front)
  const [currentPlayerId, setCurrentPlayerId] = useState(null);
  const [currentPlayerName, setCurrentPlayerName] = useState("");

  // NUEVO: Estados para el mensaje de turno finalizado
  const [showTurnEnded, setShowTurnEnded] = useState(false);

  const isMyTurn = useMemo(
    () => Number(currentPlayerId) === Number(playerId),
    [currentPlayerId, playerId]
  );

  function setDeckRemainingLS(id, remaining) {
    setRemainingDeck(remaining);
    if (typeof remaining === "number" && remaining <= 0) {
      setFinished(true);
      finishGameSafe().catch(() => {});
    }
    localStorage.setItem(`deck_remaining_${id}`, String(remaining));
    window.dispatchEvent(new CustomEvent("deck:update", { detail: { gameId: id, remaining } }));
  }

  function clearDeckRemainingLS(id) {
    setRemainingDeck(null);
    setFinished(false);
    localStorage.removeItem(`deck_remaining_${id}`);
    window.dispatchEvent(new CustomEvent("deck:update", { detail: { gameId: id, remaining: null } }));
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
      
      if (msg.includes("ya ha") || 
          msg.includes("ya está") || 
          msg.includes("already") || 
          msg.includes("started") ||
          err?.status === 400 || 
          err?.status === 409) {
        localStorage.setItem(flagKey, "true");
        console.log("✅ Partida ya iniciada anteriormente");
        return;
      }
      
      console.warn("⚠️ Error al verificar inicio de partida:", err.message || err);
    }
  }

  async function refreshTurnInfo() {
    if (!gameId) return;
    try {
      const info = await apiGET(`/game/${encodeURIComponent(gameId)}/turns`, playerId);
      setCurrentPlayerId(info.current_player_id);
      setCurrentPlayerName(info.current_player_name);
    } catch (e) {
      console.warn("No pude obtener turn info:", e);
    }
  }

  async function refreshDecksCount() {
    if (!gameId) return;
    try {
      const d = await apiGET(`/game/${encodeURIComponent(gameId)}/decks`, playerId);
      setDeckRemainingLS(gameId, d.regular_deck_count);
    } catch (refreshError) {
      console.warn("Error al refrescar deck count:", refreshError.message || refreshError);
    }
  }

  async function loadDraftCards() {
    if (!gameId || !Number.isFinite(playerId)) return;
    
    setDraftLoading(true);
    setDraftError(null);
    
    try {
      const mockDraftCards = [
        { id: "draft1", t: "Not es fast" },
        { id: "draft2", t: "Adriana Abaya" },
        { id: "draft3", t: "Mira Mapsi" }
      ];
      
      const normalized = normalizeCards(mockDraftCards);
      setDraftCards(normalized);
      
    } catch (e) {
      console.warn("Error al cargar draft:", e);
      setDraftError("No se pudieron cargar las cartas.");
      setDraftCards([]);
    } finally {
      setDraftLoading(false);
    }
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

      return {
        id: `${serverId}::${i}`,
        serverId,
        t: label,
        fromServer: true,
      };
    });
  }

  async function loadCards() {
    if (!gameId || !Number.isFinite(playerId)) return 0;
    setLoading(true);
    setError("");
    try {
      const data = await handService.get(Number(playerId), String(gameId));
      const normalized = normalizeCards(data?.cards);
      const sliced = normalized.slice(0, HAND_TARGET);
      setMyHand(sliced);
      setSelected([]);
      return sliced.length;
    } catch (e) {
      setError(toText(e));
      return 0;
    } finally {
      setLoading(false);
    }
  }

  async function autoReponer() {
    if (!gameId || !Number.isFinite(playerId) || finished) return;
    try {
      let safety = 20;
      let currentLen = myHand.length;

      while (safety-- > 0 && currentLen < HAND_TARGET && !finished) {
        try {
          await ensureGameStarted();
        } catch (startError) {
          console.warn("Error en ensureGameStarted (autoReponer):", startError.message || startError);
        }
        
        const res = await cardService.drawFromDeck({ gameId, playerId });

        const normalized = normalizeCards(res?.player_hand);
        const sliced = normalized.slice(0, HAND_TARGET);
        setMyHand(sliced);
        currentLen = sliced.length;

        if (typeof res?.remaining_deck === "number") {
          setDeckRemainingLS(gameId, res.remaining_deck);
          if (res.remaining_deck <= 0) break;
        }
        if (currentLen >= HAND_TARGET) break;
      }
    } catch (e) {
      console.error("Error en autoReponer:", e.message || e);
      setError(toText(e));
    }
  }

  // === Acciones (SIN fase/turno en el front) ===
  async function onReponer() {
    if (finished) return setError("Partida finalizada.");
    try {
      try {
        await ensureGameStarted();
      } catch (startError) {
        console.warn("Error en ensureGameStarted (onReponer):", startError.message || startError);
      }
      
      const res = await cardService.drawFromDeck({ gameId, playerId });
      const normalized = normalizeCards(res?.player_hand);
      setMyHand(normalized.slice(0, HAND_TARGET));
      if (typeof res?.remaining_deck === "number") {
        setDeckRemainingLS(gameId, res.remaining_deck);
      }
      await refreshTurnInfo();
      await refreshDecksCount();
      await loadDraftCards();
    } catch (e) {
      console.error("Error en onReponer:", e.message || e);
      setError(toText(e));
    }
  }

  // NUEVO: Función onEndTurn modificada para mostrar mensaje
  async function onEndTurn() {
    if (finished) return setError("Partida finalizada.");
    if (!isMyTurn) return setError("No es tu turno.");

    setLoading(true);
    setError("");
    try {
      await gameService.endTurn({ gameId, playerId });
      
      // MOSTRAR MENSAJE EXACTO COMO LA IMAGEN
      setShowTurnEnded(true);
      
      // Auto-ocultar después de 2.5 segundos (coordinado con la animación CSS)
      setTimeout(() => {
        setShowTurnEnded(false);
      }, 2500);
      
      await refreshTurnInfo();
      await loadDraftCards();
      console.log("Turno finalizado correctamente");
    } catch (e) {
      setError(toText(e));
    } finally {
      setLoading(false);
    }
  }

  async function onDescartar() {
    if (finished) return setError("Partida finalizada.");
    if (!isMyTurn) return setError("No es tu turno para descartar cartas.");
    if (!selected.length) return setError("Seleccioná al menos una carta para descartar.");

    const cardsToDiscard = selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer)
      .map((c) => String(c.serverId));

    if (!cardsToDiscard.length) return setError("Seleccioná cartas válidas de tu mano.");

    setLoading(true);
    setError("");
    try {
      try {
        await ensureGameStarted();
      } catch (startError) {
        console.warn("Error en ensureGameStarted (onDescartar):", startError.message || startError);
      }
      
      await handService.discard({ gameId, playerId, card_ids: cardsToDiscard });
      setSelected([]);
      await loadCards();
      await refreshDecksCount();
      await refreshTurnInfo();
      await loadDraftCards();
    } catch (e) {
      console.error("Error en onDescartar:", e.message || e);
      setError(toText(e));
    } finally {
      setLoading(false);
    }
  }

  // Init
  const didInitRef = useRef(false);
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;

    (async () => {
      if (!gameId || !Number.isFinite(playerId)) {
        setError("Falta gameId o playerId.");
        return;
      }
      
      try { 
        await ensureGameStarted(); 
      } catch (startError) {
        console.warn("Error en ensureGameStarted (init):", startError.message || startError);
      }
      
      const count = await loadCards();
      await loadDraftCards();
      if (AUTO_FILL_ON_ENTER && count < HAND_TARGET) {
        await autoReponer();
      }
      await refreshTurnInfo();
      await refreshDecksCount();
    })();

    return () => clearDeckRemainingLS(gameId);
  }, [gameId, playerId]);

  // Polling (sin WebSocket)
  useEffect(() => {
    if (!gameId) return;
    const id = setInterval(() => {
      refreshTurnInfo();
      refreshDecksCount();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [gameId, playerId]);

  // Efecto para recargar draft cuando cambie el mazo
  useEffect(() => {
    if (gameId && playerId && !finished) {
      loadDraftCards();
    }
  }, [remainingDeck, gameId, playerId, finished]);

  // Fin de partida
  const [winner, setWinner] = useState(null);
  async function finishGameSafe() {
    try {
      const res = await apiPOST(`/game/${encodeURIComponent(gameId)}/finish-game`, null, playerId);
      setWinner(res?.winner || null);
    } catch {}
  }

  // UI
  const toggle = (uid) =>
    setSelected((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));

  const seatMap = {
    1: [{ name: "J2", dx: 0, dy: -30, rot: 180 }],
  };
  const rivals = seatMap[K] || [];
  const needToFull = Math.max(0, HAND_TARGET - myHand.length);

  const disableDraw = finished;
  const disableDiscard = finished;

  if (!gameId || !Number.isFinite(playerId)) {
    return <div style={{ padding: 20 }}>⚠️ Falta gameId o playerId</div>;
  }

  return (
    <div className="mesa-page fullscreen">
      <div className="mesa-frame fill">
        <div className="mesa-cloth fill" style={{ position: "relative" }}>
          {/* NUEVO: Draft View - 3 cartas superiores */}
          <DraftView 
            draftCards={draftCards}
            loading={draftLoading}
            error={draftError}
          />

          <TableCenter remainingDeck={remainingDeck} />

          {rivals.map((r, idx) => (
            <div
              key={idx}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                transform: `translate(-50%, -50%) translate(${r.dx}vmin, ${r.dy}vmin) rotate(${r.rot}deg)`,
              }}
            >
              <OpponentHud name={r.name} rot={r.rot} isTurn={false} />
            </div>
          ))}

          {/* Mi HUD (solo Robar/Descartar) */}
          <PlayerHand
            hand={myHand}
            selectedIds={selected}
            onToggle={toggle}
            secrets={mySecrets}
            onDescartar={onDescartar}
            onReponer={onReponer}
            onPassAction={() => {}}
            onEndTurn={onEndTurn}
            needToFull={needToFull}
            isMyTurn={isMyTurn}
            disableDraw={disableDraw}
            disablePass={true}
            disableDiscard={disableDiscard}
            disableEndTurn={!isMyTurn}
            loading={loading}
            errorText={toText(error)}
          />

          {/* Estado informativo */}
          <div
            style={{
              position: "absolute",
              right: "1rem",
              top: "1rem",
              background: "rgba(0,0,0,0.5)",
              color: "white",
              padding: "0.5rem 0.75rem",
              borderRadius: 8,
              fontSize: 14,
            }}
          >
            <div>
              Jugador en turno: {currentPlayerName || "-"}
              {isMyTurn && <strong> (¡ES TU TURNO!)</strong>}
              {!isMyTurn && currentPlayerName && <span> (Esperando...)</span>}
            </div>
            <div>Acciones libres: Robar / Descartar</div>
          </div>

          {/* NUEVO: Overlay de turno finalizado*/}
          {showTurnEnded && (
            <div className="turn-ended-overlay">
              <div className="turn-ended-message">
                <h2>Finalizaste tu turno!</h2>
              </div>
            </div>
          )}

          {/* Overlay fin de partida */}
          {finished && (
            <div
              className="end-overlay"
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0,0,0,0.6)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 999,
              }}
            >
              <div
                style={{
                  background: "white",
                  padding: "1rem 1.25rem",
                  borderRadius: 12,
                  fontSize: 22,
                  fontWeight: 700,
                  boxShadow: "0 10px 30px rgba(0,0,0,0.25)",
                  minWidth: 320,
                  textAlign: "center",
                }}
              >
                🏁 Partida finalizada
                {winner && (
                  <div style={{ marginTop: 8, fontWeight: 500 }}>
                    Ganador (Murderer): <b>{winner}</b>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OpponentHud({ name, rot = 0, isTurn }) {
  const innerRot = -rot;
  return (
    <div
      className="opp-hud"
      style={{
        border: isTurn ? "3px solid gold" : "none",
        borderRadius: "12px",
        padding: "4px",
      }}
    >
      <div className="hand">
        <Card label="" w={96} h={132} innerRot={innerRot} />
      </div>
      <div className="secrets" style={{ display: "flex", gap: 8, justifyContent: "center" }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} label="S" w={84} h={120} innerRot={innerRot} />
        ))}
      </div>
      <div className="name-tag" style={{ transform: `rotate(${innerRot}deg)`, marginTop: 4 }}>
        {name}
        {isTurn && " ⭐"}
      </div>
    </div>
  );
}
