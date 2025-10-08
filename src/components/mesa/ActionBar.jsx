export default function ActionBar({ onReponer, onDescartar, onEndTurn,
  disableDraw, disableDiscard, disableEndTurn }) {
  return (
    <div className="action-bar">
      <button onClick={onReponer} disabled={disableDraw}>Robar</button>
      <button onClick={onDescartar} disabled={disableDiscard}>Descartar</button>
      <button onClick={onEndTurn} disabled={disableEndTurn}>Finalizar turno</button>
    </div>
  );
}
