import React, { useState } from "react";
import { getDetectiveEffect, youChooseSecret, opponentChoosesSecret } from "../../config/detectiveEffects";
import "../../styles/DetectiveTargetSelector.css";

/**
 * Modal para seleccionar objetivo del efecto de detective
 * Detecta el detective real del set (para Ariadne Oliver) y muestra la UI adecuada
 *
 * Props:
 * - detective: nombre del detective (o "Ariadne Oliver")
 * - cards: cartas del set objetivo
 * - players: lista de jugadores
 * - allPlayersSecrets: secretos de todos los jugadores
 * - revealedSecrets: secretos revelados
 * - myPlayerId: id del jugador actual
 * - onConfirm: callback (targetPlayerId, secretIndex)
 * - onCancel: callback
 */
const DetectiveTargetSelector = ({
  detective,
  cards = [],
  players = [],
  allPlayersSecrets = {},
  revealedSecrets = {},
  myPlayerId,
  onConfirm,
  onCancel,
}) => {
  // Si es Ariadne, buscar el detective real del set
  const detectives = [
    "Hercule Poirot", "Miss Marple", "Mr Satterthwaite", "Parker Pyne",
    "Lady Eileen 'Bundle' Brent", "Tommy Beresford", "Tuppence Beresford"
  ];
  let realDetective = detective;
  if (detective === "Ariadne Oliver") {
    realDetective = cards.find(c => detectives.includes(c)) || "Detective";
  }
  const effect = getDetectiveEffect(realDetective, cards);

  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [selectedSecret, setSelectedSecret] = useState(null);
  const [error, setError] = useState(null);

  if (!effect) {
    return (
      <div className="detective-modal-overlay">
        <div className="detective-modal error">
          <p>Error: Efecto de detective no encontrado</p>
          <button onClick={onCancel}>Cerrar</button>
        </div>
      </div>
    );
  }

  // Filtrar jugadores disponibles (excluir al jugador actual)
  const availablePlayers = players.filter(p => p.id !== myPlayerId);
  // Obtener secretos del jugador seleccionado
  const selectedPlayerSecrets = selectedPlayer ? allPlayersSecrets[selectedPlayer] || [] : [];
  const revealed = selectedPlayer ? revealedSecrets[selectedPlayer] || [] : [];

  // Detectar tipo de efecto
  const mustSeeSecrets = effect.effect?.mustSeeSecrets;
  const secretRequired = effect.effect?.secretRequired;
  const isParkerPyne = realDetective === "Parker Pyne";

  // UI principal
  return (
    <div className="detective-modal-overlay" onClick={onCancel}>
      <div className="detective-modal" onClick={e => e.stopPropagation()}>
        <div className="detective-modal-header" style={{ backgroundColor: effect.color }}>
          <span className="detective-icon">{effect.effect.icon}</span>
          <h3 className="detective-name">{effect.name}</h3>
          <button className="close-btn" onClick={onCancel} aria-label="Cerrar">✕</button>
        </div>
        <div className="detective-modal-body">
          <p className="detective-message">{effect.message}</p>
          {/* Selector de jugador */}
          <div className="detective-select-player">
            <label>Selecciona un jugador objetivo:</label>
            <select value={selectedPlayer || ""} onChange={e => setSelectedPlayer(e.target.value)}>
              <option value="" disabled>Elegir jugador…</option>
              {availablePlayers.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          {/* Selector de secreto si corresponde */}
          {selectedPlayer && (mustSeeSecrets || secretRequired) && (
            <div className="detective-select-secret">
              <label>Selecciona un secreto:</label>
              <select value={selectedSecret ?? ""} onChange={e => setSelectedSecret(Number(e.target.value))}>
                <option value="" disabled>Elegir secreto…</option>
                {selectedPlayerSecrets.map((s, idx) => (
                  <option key={idx} value={idx}>{s}</option>
                ))}
              </select>
            </div>
          )}
          {/* Selector de secreto revelado para Parker Pyne */}
          {selectedPlayer && isParkerPyne && revealed.length > 0 && (
            <div className="detective-select-secret">
              <label>Selecciona un secreto revelado para ocultar:</label>
              <select value={selectedSecret ?? ""} onChange={e => setSelectedSecret(Number(e.target.value))}>
                <option value="" disabled>Elegir secreto…</option>
                {revealed.map((idx) => (
                  <option key={idx} value={idx}>{selectedPlayerSecrets[idx]}</option>
                ))}
              </select>
            </div>
          )}
          {error && <div className="detective-error">{error}</div>}
        </div>
        <div className="detective-modal-footer">
          <button
            className="confirm-btn"
            disabled={!selectedPlayer || (secretRequired && selectedSecret === null)}
            onClick={() => {
              if (!selectedPlayer) return setError("Debes seleccionar un jugador.");
              if (secretRequired && selectedSecret === null) return setError("Debes seleccionar un secreto.");
              onConfirm(selectedPlayer, selectedSecret);
            }}
          >Confirmar</button>
        </div>
      </div>
    </div>
  );
};

export default DetectiveTargetSelector;
