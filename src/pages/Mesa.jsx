import React, { useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "../styles/mesa.css";

import { useMesaGame } from "../hooks/useMesaGame.js";
import TableCenter from "../components/TableCenter.jsx";
import PlayerHand from "../components/mesa/PlayerHand.jsx";
import DraftView from "../components/DraftView.jsx";

import OpponentHud from "../components/mesa/OpponentHud.jsx";
import TurnBadge from "../components/mesa/TurnBadge.jsx";
import EndOverlay from "../components/mesa/EndOverlay.jsx";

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
  } = state;
  
  // SOLUCIÓN APLICADA AQUÍ (Línea 43):
  const { onReponer, onDescartar, onJugarSet, onEndTurn } = actions;
  
  const { HAND_TARGET } = helpers;

  const toggle = (uid) =>
    setSelected((prev) =>
      prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]
    );

  const needToFull = Math.max(0, HAND_TARGET - myHand.length);
  const disableDraw = finished;
  const disableDiscard = finished;
  const disableEndTurn = !isMyTurn || finished;

  // Mapea selected -> serverIds para el hook
  const handleDescartar = () => {
    const serverIds = selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer)
      .map((c) => String(c.serverId));
    onDescartar(serverIds);
  };

  const handleJugarSet = () => {
    const serverIds = selected
      .map((uid) => myHand.find((c) => c.id === uid))
      .filter((c) => c?.fromServer)
      .map((c) => String(c.serverId));
    onJugarSet(serverIds);
  };

  const goToGameList = () => {
    navigate("/listarpartida");
  };
  // Rivales (posiciones simples, ajustá a tu seat map real)
  const rivals = useMemo(() => [{ name: "J2", dx: 0, dy: -33, rot: 180 }], []);

  return (
    <div className="mesa-page fullscreen">
      <div className="mesa-frame fill">
        <div className="mesa-cloth fill" style={{ position: "relative" }}>
          
          {/* SOLUCIÓN APLICADA AQUÍ (Líneas 80-84): */}
          {/* DRAFT en costado izquierdo */}
          <div className="draft-left-side">
            <DraftView draftCards={draftCards} loading={draftLoading} error={draftError} />
          </div>

          {/* Centro de mesa (contador de mazo) */}
          <TableCenter remainingDeck={remainingDeck} mesaSets={mesaSets} />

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
              <OpponentHud name={r.name} rot={r.rot} isTurn={false} />
            </div>
          ))}

          {/* Mano del jugador (sin botones) */}
          <PlayerHand
            hand={myHand}
            selectedIds={selected}
            onToggle={toggle}
            secrets={mySecrets}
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
          />

          {/* Banner de turno (arriba a la derecha) */}
          <TurnBadge
            currentPlayerName={currentPlayerName}
            isMyTurn={isMyTurn}
          />

          {/* Overlay "¡Finalizaste tu turno!" */}
          {showTurnEnded && (
            <div className="turn-ended-overlay">
              <div className="turn-ended-message">
                <h2>¡Finalizaste tu turno!</h2>
              </div>
            </div>
          )}

          {/* Overlay fin de partida */}
          <EndOverlay visible={finished} winner={winner} onBackToLobby={goToGameList} />
        </div>
      </div>
    </div>
  );
}