import secretFront from "../../assets/cards/05-secret_front.png"; // oculto
import secretBack from "../../assets/cards/06-secret_back.png"; // revelado genérico
import secretMurderer from "../../assets/cards/03-secret_murderer.png";
import secretAccomplice from "../../assets/cards/04-secret_accomplice.png";

export default function OpponentBox({
  player = {},
  rot = 0,
  isTurn = false,
  // selección
  selectedIndex = null,
  onSecretSelect = null,
  // selección del jugador completo
  isPlayerSelected = false,
  onPlayerSelect = null,
  // información de roles
  murdererInfo = null,
  accompliceInfo = null,
}) {
  const innerRot = -rot;
  
  // Determinar si este jugador es el asesino o el cómplice
  const isMurderer = murdererInfo && (
    String(player?.id) === String(murdererInfo.playerId) ||
    String(player?.player_id) === String(murdererInfo.playerId)
  );
  const isAccomplice = accompliceInfo && (
    String(player?.id) === String(accompliceInfo.playerId) ||
    String(player?.player_id) === String(accompliceInfo.playerId)
  );
  
  // Crear el nombre con emoji si aplica
  const displayName = player?.name ?? "Jugador";
  const nameWithEmoji = isMurderer 
    ? `🗡️ ${displayName}` 
    : isAccomplice 
    ? `🤝 ${displayName}` 
    : displayName;

  const secretsCount = Array.isArray(player?.secrets)
    ? player.secrets.length
    : Number.isFinite(player?.secretsCount)
    ? player.secretsCount
    : 3;

  const isRevealed = (s) => {
    if (!s) return false;
    const v =
      s.revealed ??
      s.is_revealed ??
      s.visible ??
      s.status ??
      s.state ??
      s.visibility;
    if (typeof v === "boolean") return v;
    if (typeof v === "string")
      return ["revealed", "revelado", "revelada", "visible"].includes(
        v.toLowerCase()
      );
    return false;
  };

  const normalize = (s) => {
    if (!s) return "";
    if (typeof s === "string") return s.trim();
    return (s.type ?? s.code ?? s.id ?? s.name ?? "").toString().trim();
  };

  const pickImg = (secret) => {
    // ⬅️ NO revelado: SIEMPRE 05
    if (!isRevealed(secret)) return secretFront;

    const v = normalize(secret).toLowerCase();
    if (v === "you're the murderer!!".toLowerCase() || v === "murderer")
      return secretMurderer;
    if (
      v === "you're the accomplice!".toLowerCase() ||
      v === "you're the accomplice!!".toLowerCase() ||
      v === "accomplice"
    )
      return secretAccomplice;

    return secretBack; // revelado genérico
  };

  return (
    <div
      className="opp-box"
      style={{
        position: "relative",
        border: isTurn ? "3px solid gold" : "none",
        borderRadius: 12,
        padding: 6,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        minWidth: 96,
      }}
    >
      <div
        className="secrets"
        style={{ display: "flex", gap: 6, justifyContent: "center" }}
      >
        {Array.from({ length: secretsCount }).map((_, i) => {
          const secret = Array.isArray(player.secrets)
            ? player.secrets[i]
            : undefined;
          const src = pickImg(secret);
          const revealed = isRevealed(secret);
          return (
            <img
              key={i}
              src={src}
              alt={
                revealed
                  ? `Secreto revelado ${i + 1}`
                  : `Secreto oculto ${i + 1}`
              }
              width={56}
              height={80}
              style={{
                borderRadius: 6,
                boxShadow:
                  selectedIndex === i
                    ? "0 8px 16px rgba(0,0,0,0.35)"
                    : "0 2px 6px rgba(0,0,0,0.14)",
                objectFit: "cover",
                background: "rgba(0,0,0,0.15)",
                cursor: onSecretSelect ? "pointer" : "default",
                transform:
                  selectedIndex === i
                    ? "translateY(-10px) scale(1.03)"
                    : "translateY(0) scale(1)",
                transition: "transform 120ms ease, box-shadow 120ms ease",
              }}
              onError={(e) => {
                e.currentTarget.src = revealed ? secretBack : secretFront;
              }}
              onClick={() => {
                if (typeof onSecretSelect === "function") {
                  onSecretSelect(
                    player?.id ?? player?.player_id ?? player?.uid ?? null,
                    i
                  );
                }
              }}
            />
          );
        })}
      </div>

      {/* Badge de desgracia social */}
      {(player?.is_in_social_disgrace || player?.forever_disgraced) && (
        <div
          style={{
            position: "absolute",
            top: -8,
            right: -8,
            background: player?.forever_disgraced 
              ? "linear-gradient(135deg, #8b0000, #4a0000)" 
              : "linear-gradient(135deg, #ff4444, #cc0000)",
            color: "white",
            borderRadius: "50%",
            width: 32,
            height: 32,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: player?.forever_disgraced ? 18 : 16,
            fontWeight: "bold",
            border: "2px solid rgba(255, 255, 255, 0.3)",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.5)",
            zIndex: 10,
            animation: "pulse-disgrace 2s ease-in-out infinite",
          }}
          title={player?.forever_disgraced 
            ? "Desgracia Social Permanente (Cómplice)" 
            : "En Desgracia Social"}
        >
          {player?.forever_disgraced ? "💀" : "🔥"}
        </div>
      )}

      <div
        className="name-tag"
        style={{
          transform: `rotate(${innerRot}deg)`,
          marginTop: 6,
          fontSize: 16,
          fontWeight: isPlayerSelected || isMurderer || isAccomplice ? 700 : 600,
          color: isMurderer ? "#ff6666" : isAccomplice ? "#ffb84d" : "#f0eade",
          whiteSpace: "nowrap",
          cursor: onPlayerSelect ? "pointer" : "default",
          padding: "6px 12px",
          borderRadius: 8,
          background: isMurderer 
            ? "rgba(139, 0, 0, 0.85)" 
            : isAccomplice 
            ? "rgba(139, 69, 19, 0.85)"
            : isPlayerSelected 
            ? "rgba(255, 215, 0, 0.3)" 
            : "rgba(0, 0, 0, 0.7)",
          border: isPlayerSelected 
            ? "2px solid gold" 
            : isMurderer 
            ? "2px solid #ff4444" 
            : isAccomplice 
            ? "2px solid #ffa500" 
            : "2px solid rgba(255, 255, 255, 0.2)",
          textShadow: isMurderer || isAccomplice 
            ? "0 0 10px rgba(0, 0, 0, 0.8), 0 2px 4px rgba(0, 0, 0, 0.5)" 
            : "0 2px 4px rgba(0, 0, 0, 0.5)",
          boxShadow: isMurderer 
            ? "0 4px 12px rgba(255, 68, 68, 0.4)" 
            : isAccomplice 
            ? "0 4px 12px rgba(255, 165, 0, 0.4)"
            : "0 2px 6px rgba(0, 0, 0, 0.3)",
          transition: "all 120ms ease",
        }}
        onClick={() => {
          if (typeof onPlayerSelect === "function") {
            onPlayerSelect(
              player?.id ?? player?.player_id ?? player?.uid ?? null
            );
          }
        }}
      >
        {nameWithEmoji}
      </div>
    </div>
  );
}
