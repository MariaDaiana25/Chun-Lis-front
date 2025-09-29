import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import "../styles/mesa.css";
import { handService, cardService, gameService } from "../services/apiService.js";
import API_CONFIG from "../config/api.js";
import TableCenter from "../components/TableCenter.jsx";
import PlayerHand from "../components/PlayerHand.jsx";
import Card from "../components/Card.jsx";

/* =========================
   Ajustes de mano
   ========================= */
const HAND_TARGET = 6;            // tamaño objetivo de mano
const AUTO_FILL_ON_ENTER = false; // reponer del mazo real, sin mock

const toText = (v) =>
  v == null ? "" : typeof v === "string" ? v : (v.message ?? v.detail ?? String(v));

export default function Mesa({
  opponents = 1,
  gameId: gameIdProp,     // opcional por props
  playerId: playerIdProp, // opcional por props
}) {
  // ids por URL o props
  const { game_id: gUrl, player_id: pUrl, partidaId, jugadorId } = useParams();

  // helper: primer valor numérico válido
  const firstFinite = (...vals) => {
    for (const v of vals) {
      const n = v == null ? NaN : Number(v);
      if (Number.isFinite(n)) return n;
    }
    return NaN;
  };

  // gameId con fallback a localStorage("partida_id")
  const gameId =
    String(gameIdProp ?? gUrl ?? partidaId ?? localStorage.getItem("partida_id") ?? "") || "";

  // playerId numérico con fallback a localStorage("player_id")
  const playerId = firstFinite(
    playerIdProp,
    pUrl,
    jugadorId,
    Number(localStorage.getItem("player_id"))
  );

  const K = Math.max(1, Math.min(opponents, 5));

  // Estado
  const [myHand, setMyHand] = useState([]);
  const [selected, setSelected] = useState([]); // ← SOLO IDs
  const [mySecrets] = useState(["S1", "S2", "S3"]); // decorativo
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [remainingDeck, setRemainingDeck] = useState(() => {
  const raw = localStorage.getItem(`deck_remaining_${gameId}`);
  if (raw == null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
  });

  // ==== helpers contador de mazo (localStorage + estado) ====
  function setDeckRemainingLS(id, remaining) {
    setRemainingDeck(remaining);
    localStorage.setItem(`deck_remaining_${id}`, String(remaining));
    // por si otros componentes escuchan
    window.dispatchEvent(new CustomEvent("deck:update", { detail: { gameId: id, remaining } }));
  }

  function clearDeckRemainingLS(id) {
    setRemainingDeck(null);
    localStorage.removeItem(`deck_remaining_${id}`);
    window.dispatchEvent(new CustomEvent("deck:update", { detail: { gameId: id, remaining: null } }));
  }

  // ======== START SAFE ========
  async function ensureGameStarted() {
    if (!gameId) return;
    const flagKey = `game_started_${gameId}`;
    const startedFlag = localStorage.getItem(flagKey);
    if (startedFlag === "true") return;

    try {
      // ajustá si tu endpoint real es /game/start-game/{id}
      await gameService.start?.({ game_id: String(gameId), host_id: Number(playerId) });
      localStorage.setItem(flagKey, "true");
    } catch (err) {
      const msg = (err?.message || "").toLowerCase();
      if (err?.status === 400 || err?.status === 409 || msg.includes("ya ha") || msg.includes("ya está")) {
        localStorage.setItem(flagKey, "true");
      } else {
        console.warn("No se pudo marcar started (continúo):", err);
      }
    }
  }

  // normalizar cartas del back (HandResponse.cards = list[str] o lista de objetos)
  function normalizeCards(raw) {
    const arr = Array.isArray(raw) ? raw : [];
    return arr.map((c, i) =>
      typeof c === "string"
        ? { id: String(c).trim(), t: String(c).trim(), fromServer: true }
        : {
            id: String(c.id ?? c.uid ?? c.codigo ?? `c_${i}`).trim(),
            t:  String(c.t  ?? c.name ?? c.label  ?? c.codigo ?? `C${i + 1}`).trim(),
            fromServer: true,
          }
    );
  }

  /** GET del back y seteo de mano */
  async function loadCards() {
    if (!gameId || !Number.isFinite(playerId)) {
      setError("Falta gameId o playerId.");
      return 0;
    }
    setLoading(true); setError("");
    try {
      const data = await handService.get({ gameId, playerId });
      const normalized = normalizeCards(data?.cards);
      setMyHand(normalized);
      setSelected([]);
      return normalized.length;
    } catch (e) {
      if (e?.status === 404 && /Mano no encontrada/i.test(e.message || "")) {
        setMyHand([]);
        setSelected([]);
        setError("");
        return 0;
      }
      setError(toText(e));
      return 0;
    } finally {
      setLoading(false);
    }
  }

  /** Roba del mazo hasta HAND_TARGET o hasta que no quede mazo (versión con contador local) */
  async function autoReponer() {
    if (!gameId || !Number.isFinite(playerId)) return;

    try {
      let safety = 20;                // evita loops infinitos
      let currentLen = myHand.length; // usar contador local, no el estado React

      while (safety-- > 0 && currentLen < HAND_TARGET) {
        await ensureGameStarted();

        const res = await cardService.drawFromDeck({ gameId, playerId });
        // logs útiles de diagnóstico
        console.log("[drawFromDeck]", {
          added_card: res?.added_card,
          remaining_deck: res?.remaining_deck,
          before: currentLen
        });

        const normalized = normalizeCards(res?.player_hand);
        setMyHand(normalized);
        currentLen = normalized.length;

        if (typeof res?.remaining_deck === "number") {
          setDeckRemainingLS(gameId, res.remaining_deck);
          if (res.remaining_deck <= 0) {
            console.warn("Mazo vacío, no se puede seguir reponiendo.");
            break;
          }
        }

        if (currentLen >= HAND_TARGET) break;
      }
    } catch (e) {
      const msg = e?.message || toText(e);
      if (/No hay cartas en el mazo/i.test(msg)) {
        console.warn("Mazo vacío.");
        setDeckRemainingLS(gameId, 0);
      } else {
        setError(msg);
      }
    }
  }

  // Al entrar: asegurar started -> cargar mano -> reponer si falta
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
      if (!AUTO_FILL_ON_ENTER && count < HAND_TARGET) {
        await autoReponer(); // del mazo real
      }
    })();

    // limpiar contador si cambia de partida
    return () => clearDeckRemainingLS(gameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, playerId]);

  // selección: solo ids (acá tus ids son el texto de la carta)
  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  // POST /game/discard-card → { game_id, player_id, card_ids }
  async function onDescartar() {
    if (!gameId || !Number.isFinite(playerId)) {
      setError("No hay partida o jugador activo para descartar.");
      return;
    }
    if (!selected.length) {
      setError("Seleccioná al menos una carta para descartar.");
      return;
    }

    // Solo descartar cartas REALES (del servidor)
    const serverIds = selected
      .map((sel) => myHand.find((c) => c.id === sel))
      .filter((c) => c?.fromServer)
      .map((c) => String(c.id).trim());

    if (serverIds.length === 0) {
      setError("No podés descartar cartas de relleno.");
      return;
    }

    setLoading(true); setError("");
    try {
      await ensureGameStarted();
      await handService.discard({ gameId, playerId, card_ids: serverIds });
      setSelected([]);
      const count = await loadCards();
      if (count < HAND_TARGET) {
        await autoReponer();
      }
    } catch (e) {
      setError(e?.message || toText(e)); // ej: "No es tu turno", "No posees la carta"
    } finally {
      setLoading(false);
    }
  }

  // Reponer manual (si dejás botón visible desde PlayerHand)
  async function onReponer() {
    await ensureGameStarted();
    await autoReponer();
  }

  /* =========================
     WebSocket de la partida
     ========================= */
  const wsRef = useRef(null);
  const reloadTimerRef = useRef(null);

  function buildWsUrl() {
    const httpBase = API_CONFIG.BASE_URL || "http://127.0.0.1:8000";
    const wsBase = httpBase.replace(/^http/i, "ws");

    return `${wsBase}/ws/${encodeURIComponent(gameId)}`;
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
        const msg = JSON.parse(evt.data);

        if (msg?.event === "draw_from_deck") {
          if (typeof msg?.remaining_in_deck === "number") {
            setDeckRemainingLS(gameId, msg.remaining_in_deck);
          }
          if (Number(msg?.player_id) === Number(playerId)) {
            scheduleReload(80);
          }
        }

        if (msg?.event === "discard_cards") {
          if (Number(msg?.player_id) === Number(playerId)) {
            scheduleReload(80);
          }
        }
      } catch { /* ignore non-JSON */ }
    };

    ws.onclose = () => { wsRef.current = null; };

    return () => {
      if (reloadTimerRef.current) {
        clearTimeout(reloadTimerRef.current);
        reloadTimerRef.current = null;
      }
      try { ws.close(); } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, playerId]);

  // Rivales (igual)
  const seatMap = {
    1: [{ name: "J2", dx:   0, dy: -30, rot: 180 }],
    2: [
      { name: "J2", dx:   0, dy: -30, rot: 180 },
      { name: "J3", dx: -60, dy: -30, rot: 180 },
    ],
    3: [
      { name: "J2", dx:   0, dy: -30, rot: 180 },
      { name: "J3", dx: -60, dy: -30, rot: 180 },
      { name: "J4", dx:  60, dy: -30, rot: 180 },
    ],
    4: [
      { name: "J2", dx:   0, dy: -30, rot: 180 },
      { name: "J3", dx: -60, dy: -30, rot: 180 },
      { name: "J4", dx:  60, dy: -30, rot: 180 },
      { name: "J5", dx: -60, dy:  30, rot: 0 },
    ],
    5: [
      { name: "J2", dx:   0, dy: -30, rot: 180 },
      { name: "J3", dx: -60, dy: -30, rot: 180 },
      { name: "J4", dx:  60, dy: -30, rot: 180 },
      { name: "J5", dx: -60, dy:  30, rot: 0 },
      { name: "J6", dx:  60, dy:  30, rot: 0 },
    ],
  };
  const rivals = seatMap[K] || [];

  const needToFull = Math.max(0, HAND_TARGET - myHand.length);
  const disableDiscard = !gameId || !Number.isFinite(playerId) || selected.length === 0;

  return (
    <div className="mesa-page fullscreen">
      <div className="mesa-frame fill">
        <div className="mesa-cloth fill">

          {/* Centro con contador sobre MAZO */}
          <TableCenter remainingDeck={remainingDeck} />

          {/* Rivales */}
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
              <OpponentHud name={r.name} rot={r.rot} />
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
        </div>
      </div>
    </div>
  );
}

/* ====== HUD del oponente ====== */
const OPP_HAND_W = 96;
const OPP_HAND_H = 132;
const OPP_SECRET_W = 84;
const OPP_SECRET_H = 120;
const OPP_SECRET_COUNT = 3;

function OpponentHud({ name, rot = 0 }) {
  const innerRot = -rot;
  return (
    <div className="opp-hud">
      <div className="hand" style={{ transform: "none" }}>
        <Card label="" w={OPP_HAND_W} h={OPP_HAND_H} innerRot={innerRot} />
      </div>
      <div className="secrets" style={{ transform: "none", gap: 8, display: "flex", justifyContent: "center" }}>
        {Array.from({ length: OPP_SECRET_COUNT }).map((_, i) => (
          <Card key={i} label="S" w={OPP_SECRET_W} h={OPP_SECRET_H} innerRot={innerRot} />
        ))}
      </div>
      <div className="name-tag" style={{ transform: `rotate(${innerRot}deg)`, marginTop: 4 }}>
        {name}
      </div>
    </div>
  );
}
