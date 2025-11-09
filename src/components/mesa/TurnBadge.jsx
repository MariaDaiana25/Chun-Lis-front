// TurnBadge.jsx
export default function TurnBadge({ currentPlayerName, isMyTurn }) {
  const displayName =
    currentPlayerName || (isMyTurn ? (localStorage.getItem("player_name") || "") : "");

  return (
    <div className="turn-banner">
      <div>
        Jugador en turno: {displayName || "-"}
        {isMyTurn ? (
          <strong> (¡ES TU TURNO!)</strong>
        ) : displayName ? (
          " (Esperando...)"
        ) : (
          ""
        )}
      </div>
      <div>Acciones libres: Robar / Descartar</div>
    </div>
  );
}
