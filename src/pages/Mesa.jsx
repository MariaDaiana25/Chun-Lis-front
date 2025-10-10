// src/pages/Mesa.jsx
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

  // Toma el primer número válido
  const firstFinite = (...vals) => {
    for (const v of vals) {
      const n = v == null ? NaN : Number(v);
      if (Number.isFinite(n)) return n;
    }
    return NaN;
  };

  // Resolver IDs desde props, URL o localStorage
  const gameId =
    String(gameIdProp ?? gUrl ?? partidaId ?? localStorage.getItem("partida_id") ?? "") || "";
  const playerId = firstFinite(
    playerIdProp,
    pUrl,
    jugadorId,
    Number(localStorage.getItem("player_id"))
  );

  if (!gameId || !Number.isFinite(playerId)) {
    return <div style={{ padding: 20 }}>⚠️ Falta gameId o playerId</div>;
  }

  // Hook con toda la lógica de juego/HTTP/polling
  const { state, actions, helpers } = useMesaGame({ gameId, playerId });

  const {
    myHand,
    selected,
    remainingDeck,
    finished,
    winner,
    currentPlayerName,
    isMyTurn,
    loading,
    error,
  } = state;

  const { onReponer, onDescartar, onEndTurn, toggleSelect } = actions;

  const { needToFull, disableDraw, disableDiscard, disableEndTurn } = helpers;

  // Rivales (placeholder, podés calcularlos según maxPlayers)
  const rivals = useMemo(() => [{ name: "J2", dx: 0, dy: -33, rot: 180 }], []);

  // Volver al lobby (lo usa EndOverlay)
  const goToLobby = () => {
    const id = localStorage.getItem("partida_id") || gameId;
    navigate(`/lobby/${id}`);
  };

  return (
    <div className="mesa-page fullscreen">
      <div className="mesa-frame fill">
        <div className="mesa-cloth fill">{/* position: relative en CSS */} 
          {/* Centro: contador de mazo */}
          <TableCenter remainingDeck={remainingDeck} />

          {/* Rivales posicionados en la mesa */}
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

          {/* HUD del jugador (solo botones de abajo si PlayerHand ya lo maneja) */}
          <PlayerHand
            hand={myHand}
            selectedIds={selected}
            onToggle={toggleSelect}           // o (uid) => setSelected(...)
            secrets={["S1", "S2", "S3"]}
            onDescartar={() => onDescartar()} // el hook usa 'selected' si no le pasás IDs
            onReponer={onReponer}
            onPassAction={() => {}}           // mantener si el componente lo espera
            onEndTurn={onEndTurn}
            needToFull={needToFull}
            isMyTurn={isMyTurn}
            disableDraw={disableDraw}
            disablePass={true}
            disableDiscard={disableDiscard}
            disableEndTurn={disableEndTurn}
            loading={loading}
            errorText={error}
          />

          {/* Banner de turno (usa tu componente si existe) */}
          {typeof TurnBadge === "function" ? (
            <TurnBadge current={currentPlayerName} isMyTurn={isMyTurn} />
          ) : (
            <div className="turn-banner">
              Jugador en turno: {currentPlayerName || "-"}
              {isMyTurn ? <strong> (¡ES TU TURNO!)</strong> : currentPlayerName ? " (Esperando...)" : ""}
            </div>
          )}

          {/* Overlay fin de partida con ganador y volver al lobby */}
          <EndOverlay visible={finished} winner={winner} onBackToLobby={goToLobby} />
        </div>
      </div>
    </div>
  );
}
