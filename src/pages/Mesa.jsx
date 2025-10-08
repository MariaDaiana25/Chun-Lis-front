import React, { useMemo } from "react";
import { useParams } from "react-router-dom";
import "../styles/mesa.css";
import { useMesaGame } from "../hooks/useMesaGame.js";
import TableCenter from "../components/TableCenter.jsx";
import PlayerHand from "../components/PlayerHand.jsx";
import OpponentHud from "../components/mesa/OpponentHud.jsx";
import TurnBadge from "../components/mesa/TurnBadge.jsx";
import EndOverlay from "../components/mesa/EndOverlay.jsx";

export default function Mesa({ gameId: gameIdProp, playerId: playerIdProp }) {
  const { game_id: gUrl, player_id: pUrl, partidaId, jugadorId } = useParams();
  const firstFinite = (...vals) => { for (const v of vals) { const n = v==null?NaN:Number(v); if (Number.isFinite(n)) return n; } return NaN; };
  const gameId = String(gameIdProp ?? gUrl ?? partidaId ?? localStorage.getItem("partida_id") ?? "") || "";
  const playerId = firstFinite(playerIdProp, pUrl, jugadorId, Number(localStorage.getItem("player_id")));

  if (!gameId || !Number.isFinite(playerId)) return <div style={{ padding: 20 }}>⚠️ Falta gameId o playerId</div>;

  const { state, actions, helpers } = useMesaGame({ gameId, playerId });
  const { myHand, selected, setSelected, remainingDeck, finished, currentPlayerName, isMyTurn, loading, error } = state;
  const { onReponer, onDescartar, onEndTurn } = actions;
  const { HAND_TARGET } = helpers;

  const toggle = (uid) => setSelected(prev => prev.includes(uid) ? prev.filter(x => x !== uid) : [...prev, uid]);
  const needToFull = Math.max(0, HAND_TARGET - myHand.length);
  const rivals = useMemo(() => [{ name: "J2", dx: 0, dy: -33, rot: 180 }], []);
  const disableDraw = finished, disableDiscard = finished;

return (
  <div className="mesa-page fullscreen">
    <div className="mesa-frame fill">
      <div className="mesa-cloth fill">{/* <- relative, clave! */}
        <TableCenter remainingDeck={remainingDeck} />
        {/* rivales posicionados */}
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

        {/* HUD del jugador: PlayerHand debe renderizar con .hud-bottom .my-hand */}
        <PlayerHand
          /* props… */
        />

        {/* Usa clase turn-banner para coincidir con tu CSS */}
        <div className="turn-banner">
          Jugador en turno: {currentPlayerName || "-"}
          {isMyTurn ? <strong> (¡ES TU TURNO!)</strong> : currentPlayerName ? " (Esperando...)" : ""}
        </div>

        <EndOverlay visible={finished} winner={null} />
      </div>
    </div>
  </div>
);
}
