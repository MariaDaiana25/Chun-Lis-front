// TurnBadge.jsx
export default function TurnBadge({ currentPlayerName, isMyTurn }) {
  return (
    <div className="turn-banner">
      <div>
        Jugador en turno: {currentPlayerName || "-"}
        {isMyTurn ? <strong> (¡ES TU TURNO!)</strong> : currentPlayerName ? " (Esperando...)" : ""}
      </div>
      <div>Acciones libres: Robar / Descartar</div>
    </div>
  );
}
