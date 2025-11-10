import React from "react";
import Card from "../Card.jsx";
import secretBack from "../../assets/cards/06-secret_back.png";
import secretMurderer from "../../assets/cards/03-secret_murderer.png";
import secretAccomplice from "../../assets/cards/04-secret_accomplice.png";

export default function PlayerHand({
  hand = [],
  selectedIds = [],
  onToggle = () => {},
  secrets = ["S1", "S2", "S3"],
  showOwnSecrets = false, // <-- nuevo prop para mostrar secretos reales

  onDescartar = () => {},
  onReponer = () => {},
  onPassAction = () => {},
  onEndTurn = () => {},
  onJugarSet = () => {},
  onJugarEvent = () => {},

  needToFull = 0,
  disableDraw = false,
  disablePass = false,
  disableDiscard = false,
  disableEndTurn = false,
  disableJugarSet = false, // corregido el typo
  disableJugarEvent = false,
  loading = false,
  errorText = "",
  isMyTurn = true,

  // Props para selección de secretos propios
  onSecretSelect = null,
  selectedSecretIndex = null,
  // Array de índices de secretos revelados
  revealedSecretIndexes = [],
  
  // Props para el botón de jugar set con revelación de secreto
  hasSecretToReveal = false,
  playSetButtonText = "Jugar Set",
  
  // Nuevo prop: permite seleccionar secretos revelados (para Parker Pyne)
  allowSelectRevealed = false,
}) {
  // Función auxiliar para elegir imagen del secreto
  const pickSecretImg = (secret) => {
    if (secret === "You're the Murderer!!") return secretMurderer;
    if (secret === "You're the Accomplice!") return secretAccomplice;
    return secretBack;
  };

  return (
    <div
      className="hud-bottom hud-tight"
      //style={{ border: "2px solid rgba(238, 17, 231, 1)" }}
    >
      <div style={{ minHeight: 18, color: "#f0eade" }}>
        {loading ? "Cargando..." : errorText || ""}
      </div>

      <div className="hand my-hand" style={{ transform: "scale(0.86)" }}>
        {hand.map((c) => (
          <Card
            key={c.id}
            label={c.t}
            w={84}
            h={120}
            active={selectedIds.includes(c.id)}
            onClick={() => onToggle(c.id)}
            type={c.type}
            characterData={c.characterData}
          />
        ))}
      </div>

      <div className="secrets">
        {secrets.map((secret, i) => {
          const isRevealed = Array.isArray(revealedSecretIndexes) && revealedSecretIndexes.includes(i);
          const canSelect = onSecretSelect && (allowSelectRevealed || !isRevealed);
          const isSelected = selectedSecretIndex === i;
          
          return (
            <div
              key={i}
              style={{
                position: "relative",
                display: "inline-block",
                margin: "0 4px",
              }}
            >
              <img
                src={showOwnSecrets ? pickSecretImg(secret) : secretBack}
                alt={`Secreto ${i + 1}`}
                width={64}
                height={94}
                style={{
                  borderRadius: "8px",
                  boxShadow: isSelected
                    ? "0 8px 16px rgba(218, 165, 32, 0.8)"
                    : canSelect && isRevealed && allowSelectRevealed
                    ? "0 4px 12px rgba(218, 165, 32, 0.5)"
                    : "0 2px 8px rgba(0,0,0,0.18)",
                  cursor: canSelect ? "pointer" : "default",
                  transform: isSelected
                    ? "translateY(-12px) scale(1.05)"
                    : "translateY(0) scale(1)",
                  transition: "transform 120ms ease, box-shadow 120ms ease",
                  filter: isRevealed ? "brightness(1.2)" : "none",
                  opacity: isRevealed ? 0.9 : 1,
                  border: isSelected && allowSelectRevealed && isRevealed 
                    ? "3px solid rgba(218, 165, 32, 1)" 
                    : "none",
                }}
                onClick={() => {
                  if (canSelect) {
                    onSecretSelect(i);
                  }
                }}
              />
              {isRevealed && (
                <>
                  {/* Overlay semi-transparente sobre toda la carta */}
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      background: allowSelectRevealed 
                        ? "rgba(218, 165, 32, 0.3)" 
                        : "rgba(0, 0, 0, 0.4)",
                      borderRadius: "8px",
                      pointerEvents: "none",
                      animation: allowSelectRevealed ? "pulse 2s infinite" : "none",
                    }}
                  />
                  {/* Ojo pequeño en la esquina superior derecha */}
                  <div
                    style={{
                      position: "absolute",
                      top: "4px",
                      right: "4px",
                      width: "24px",
                      height: "24px",
                      background: allowSelectRevealed 
                        ? "rgba(218, 165, 32, 0.9)" 
                        : "rgba(0, 0, 0, 0.8)",
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      pointerEvents: "none",
                      border: allowSelectRevealed 
                        ? "2px solid rgba(255, 215, 0, 1)"
                        : "1px solid rgba(255, 215, 0, 0.8)",
                      fontSize: "14px",
                    }}
                  >
                    👁️
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      <div className="controls" style={{ gap: 8 }}>
        <button
          onClick={onReponer}
          disabled={disableDraw}
          title="Robar carta (acción principal)"
        >
          Robar {needToFull > 0 ? `(+${needToFull})` : ""}
        </button>

        <button
          onClick={onDescartar}
          disabled={disableDiscard || selectedIds.length === 0}
          title="Descartar cartas seleccionadas"
        >
          Descartar {selectedIds.length ? `(${selectedIds.length})` : ""}
        </button>

        <button
          onClick={onEndTurn}
          disabled={disableEndTurn}
          title="Finalizar tu turno"
        >
          Finalizar Turno
        </button>

        <button
          onClick={onJugarSet}
          disabled={disableJugarSet || selectedIds.length === 0}
          title={hasSecretToReveal ? "Jugar set y revelar secreto del rival" : "Jugar un set de cartas de detective"}
          style={{
            background: hasSecretToReveal 
              ? "linear-gradient(135deg, #e91e63, #c2185b)" 
              : undefined,
            fontWeight: hasSecretToReveal ? "bold" : undefined,
          }}
        >
          {playSetButtonText}
        </button>

        <button 
          onClick={onJugarEvent}
          disabled={disableJugarEvent}
          title="Jugar carta de evento"
        >
          jugar carta
        </button>
      </div>
    </div>
  );
}
