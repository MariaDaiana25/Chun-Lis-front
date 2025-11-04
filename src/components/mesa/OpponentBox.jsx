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
}) {
  const innerRot = -rot;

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

      <div
        className="name-tag"
        style={{
          transform: `rotate(${innerRot}deg)`,
          marginTop: 6,
          fontSize: 16,
          fontWeight: "bold",
          color: "#fff",
          whiteSpace: "nowrap",
          cursor: onPlayerSelect ? "pointer" : "default",
          padding: "4px 8px",
          borderRadius: 6,
          background: isPlayerSelected
            ? "rgba(255, 215, 0, 0.3)"
            : "transparent",
          border: isPlayerSelected ? "2px solid gold" : "2px solid transparent",
          transition: "all 120ms ease",
          fontWeight: isPlayerSelected ? 600 : 400,
        }}
        onClick={() => {
          if (typeof onPlayerSelect === "function") {
            onPlayerSelect(
              player?.id ?? player?.player_id ?? player?.uid ?? null
            );
          }
        }}
      >
        {player?.name ?? "Jugador"}
      </div>
    </div>
  );
}
