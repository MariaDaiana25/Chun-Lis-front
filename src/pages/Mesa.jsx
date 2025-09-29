import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import "../styles/mesa.css";
import { handService, cardService, gameService } from "../services/apiService.js";
import API_CONFIG from "../config/api.js";
import TableCenter from "../components/TableCenter.jsx";
import PlayerHand from "../components/PlayerHand.jsx";
import Card from "../components/Card.jsx";

const HAND_TARGET = 6;
const AUTO_FILL_ON_ENTER = false;

const toText = (v) =>
  v == null ? "" : typeof v === "string" ? v : (v.message ?? v.detail ?? String(v));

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

  // 🔹 maxPlayers desde localStorage
  const storedMaxPlayers = Number(localStorage.getItem("maxPlayer"));
  const rivalsCount = Number.isFinite(storedMaxPlayers) ? storedMaxPlayers - 1 : 1;
  const K = Math.max(1, Math.min(rivalsCount, 5));

  const [myHand, setMyHand] = useState([]);
  const [selected, setSelected] = useState([]);
  const [mySecrets] = useState(["S1", "S2", "S3"]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [remainingDeck, setRemainingDeck] = useState(null);

  // 🔹 Nuevo estado para saber quién tiene el turno
  const [currentTurnPlayerId, setCurrentTurnPlayerId] = useState(null);

  function setDeckRemainingLS(id, remaining) {
    setRemainingDeck(remaining);
    localStorage.setItem(`deck_remaining_${id}`, String(remaining));
    window.dispatchEvent(new CustomEvent("deck:update", { detail: { gameId: id, remaining } }));
  }

  function clearDeckRemainingLS(id) {
    setRemainingDeck(null);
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
      if (msg.includes("ya ha") || msg.includes("ya está") || err?.status === 409) {
        localStorage.setItem(flagKey, "true");
      } else {
        console.warn("No se pudo iniciar la partida:", err);
        throw err;
      }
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
    if (!gameId || !Number.isFinite(playerId)) return;
    try {
      let safety = 20;
      let currentLen = myHand.length;

      while (safety-- > 0 && currentLen < HAND_TARGET) {
        await ensureGameStarted();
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
      setError(toText(e));
    }
  }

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
      } catch {}
      const count = await loadCards();
      if (!AUTO_FILL_ON_ENTER && count < HAND_TARGET) {
        await autoReponer();
      }
    })();

    return () => clearDeckRemainingLS(gameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, playerId]);

  const toggle = (uid) =>
    setSelected((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));

  async function onDescartar() {
    if (!gameId || !Number.isFinite(playerId)) {
      setError("No hay partida o jugador activo para descartar.");
      return;
    }
    if (!selected.length) {
      setError("Seleccioná al menos una carta para descartar.");
      return;
    }

    const cardsToDiscard = selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer);

    if (!cardsToDiscard.length) {
      setError("No podés descartar cartas de relleno.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      await ensureGameStarted();
      for (const card of cardsToDiscard) {
        await handService.discard({
          gameId,
          playerId,
          card_ids: [String(card.serverId)],
        });
      }
      setSelected([]);
      const count = await loadCards();
      if (count < HAND_TARGET) {
        await autoReponer();
      }
    } catch (e) {
      setError(toText(e));
    } finally {
      setLoading(false);
    }
  }

  async function onReponer() {
    try {
      await ensureGameStarted();
      await autoReponer();
    } catch (e) {
      setError(toText(e));
    }
  }

  // 🔹 Nuevo: finalizar turno
  async function onEndTurn() {
    try {
      const res = await gameService.endTurn({ gameId, playerId });
      console.log("Turno finalizado:", res);
      if (res?.current_turn_player_id) {
        setCurrentTurnPlayerId(res.current_turn_player_id);
      }
    } catch (e) {
      setError(toText(e));
    }
  }

  const wsRef = useRef(null);
  const reloadTimerRef = useRef(null);

  function buildWsUrl() {
    const httpBase = API_CONFIG.BASE_URL || "http://127.0.0.1:8000";
    const wsBase = httpBase.replace(/^http/i, "ws");
    return `${wsBase}/game/ws/${encodeURIComponent(gameId)}`;
  }

  function scheduleReload(delay = 120) {
    if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
    reloadTimerRef.current = setTimeout(() => {
      loadCards();
    }, delay);
  }

  useEffect(() => {
    if (!gameId) return;
    const url = buildWsUrl();
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onmessage = (evt) => {
      try {
        const raw = JSON.parse(evt.data);
        const evtType = raw?.event ?? raw?.type;
        const payload = raw?.payload ?? raw;

        if (evtType === "turn_changed") {
          setCurrentTurnPlayerId(payload?.current_turn_player_id);
        }

        if (evtType === "draw_from_deck" || evtType === "discard_cards") {
          if (Number(payload?.player_id) === Number(playerId)) {
            scheduleReload(80);
          }
          if (typeof payload?.remaining_in_deck === "number") {
            setDeckRemainingLS(gameId, payload.remaining_in_deck);
          }
        }
      } catch {}
    };

    ws.onclose = () => {
      wsRef.current = null;
    };

    return () => {
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
      try {
        ws.close();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, playerId]);

  const seatMap = {
    1: [{ name: "J2", dx: 0, dy: -30, rot: 180 }],
  };
  const rivals = seatMap[K] || [];
  const needToFull = Math.max(0, HAND_TARGET - myHand.length);
  const disableDiscard = !gameId || !Number.isFinite(playerId) || selected.length === 0;

  if (!gameId || !Number.isFinite(playerId)) {
    return <div style={{ padding: 20 }}>⚠️ Falta gameId o playerId</div>;
  }
  if (error) {
    return <div style={{ padding: 20, color: "crimson" }}>Error: {error}</div>;
  }

  return (
    <div className="mesa-page fullscreen">
      <div className="mesa-frame fill">
        <div className="mesa-cloth fill">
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

          {/* Mi HUD */}
          <PlayerHand
            hand={myHand}
            selectedIds={selected}
            onToggle={toggle}
            secrets={mySecrets}
            onDescartar={onDescartar}
            onReponer={onReponer}
            needToFull={needToFull}
            disableDiscard={disableDiscard}
            loading={loading}
            errorText={toText(error)}
          />

          {/* 🔹 Botón Finalizar Turno visible solo si es tu turno */}
          {Number(currentTurnPlayerId) === Number(playerId) && (
            <button
              onClick={onEndTurn}
              className="end-turn-button"
              style={{
                marginTop: "1rem",
                padding: "0.5rem 1rem",
                background: "crimson",
                color: "white",
                border: "none",
                borderRadius: "8px",
              }}
            >
              Finalizar Turno
            </button>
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
