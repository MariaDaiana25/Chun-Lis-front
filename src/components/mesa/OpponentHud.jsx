import OpponentBox from "./OpponentBox.jsx";

// imágenes para fallback del modo single
import secretFront from "../../assets/cards/05-secret_front.png";

export default function OpponentHud({
  players = null,     // array de jugadores (modo group)
  player = null,      // jugador único (modo single recomendado)
  name,               // compat: nombre suelto
  rot = 0,
  isTurn = false,
  // selección hacia arriba
  onSecretSelect = null,
  selectedSecret = null, // { opponentId, index }
  // selección de jugador completo
  onPlayerSelect = null,
  selectedPlayerId = null,
  // información de roles
  murdererInfo = null,
  accompliceInfo = null,
  // secreto con borde dorado (Satterthwaite + Wildcard)
  goldenSecret = null,
}) {
  // --- MODO GROUP: si viene un array de players, delega a OpponentBox por cada uno
  if (Array.isArray(players) && players.length > 0) {
    return (
      <div className="opp-hud-group" style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
        {players.map((p, idx) => (
          <OpponentBox
            key={p?.id ?? idx}
            player={p}
            rot={rot}
            isTurn={isTurn}
            onSecretSelect={onSecretSelect}
            selectedIndex={
              selectedSecret && String(selectedSecret.opponentId) === String(p?.id)
                ? selectedSecret.index
                : null
            }
            onPlayerSelect={onPlayerSelect}
            isPlayerSelected={selectedPlayerId != null && String(selectedPlayerId) === String(p?.id)}
            murdererInfo={murdererInfo}
            accompliceInfo={accompliceInfo}
            goldenSecret={goldenSecret}
          />
        ))}
      </div>
    );
  }

  // --- MODO SINGLE con objeto player (preferido)
  if (player) {
    return (
      <OpponentBox
        player={player}
        rot={rot}
        isTurn={isTurn}
        onSecretSelect={onSecretSelect}
        selectedIndex={
          selectedSecret && String(selectedSecret.opponentId) === String(player?.id)
            ? selectedSecret.index
            : null
        }
        onPlayerSelect={onPlayerSelect}
        isPlayerSelected={selectedPlayerId != null && String(selectedPlayerId) === String(player?.id)}
        murdererInfo={murdererInfo}
        accompliceInfo={accompliceInfo}
        goldenSecret={goldenSecret}
      />
    );
  }

  // --- MODO SINGLE legacy: solo nombre
  const innerRot = -rot;
  const secretsCount = 3;
  const displayName = name ?? "Jugador";

  return (
    <div
      className="opp-hud"
      style={{
        border: isTurn ? "3px solid gold" : "none",
        borderRadius: 12,
        padding: 6,
        display: "inline-block",
      }}
    >
      <div className="secrets" style={{ display: "flex", gap: 8, justifyContent: "center" }}>
        {Array.from({ length: secretsCount }).map((_, i) => (
          <img
            key={i}
            src={secretFront}                // NO revelado → 05 (como pediste)
            alt={`Secreto oculto ${i + 1}`}
            width={56}
            height={80}
            style={{
              borderRadius: 6,
              boxShadow: "0 2px 6px rgba(0,0,0,0.14)",
              objectFit: "cover",
              background: "rgba(0,0,0,0.15)",
            }}
            onError={(e) => {
              if (e.currentTarget.src !== secretFront) {
                e.currentTarget.src = secretFront; // evita mostrar el ALT rotado
              }
            }}
          />
        ))}
      </div>

      <div
        className="name-tag"
        style={{
          transform: `rotate(${innerRot}deg)`, // solo el nombre rota
          marginTop: 6,
          fontSize: 12,
          whiteSpace: "nowrap",
        }}
      >
        {displayName}
      </div>
    </div>
  );
}
