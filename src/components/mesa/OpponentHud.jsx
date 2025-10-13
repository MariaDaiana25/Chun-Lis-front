import Card from "../Card.jsx";
import secretFront from "../../assets/cards/05-secret_front.png";

export default function OpponentHud({ name, rot = 0, isTurn }) {
  const innerRot = -rot;
  return (
    <div
      className="opp-hud"
      style={{
        border: isTurn ? "3px solid gold" : "none",
        borderRadius: 12,
        padding: 4,
      }}
    >
      <div className="hand">
        <Card label="" w={66} h={102} innerRot={innerRot} />
      </div>
      <div
        className="secrets"
        style={{ display: "flex", gap: 8, justifyContent: "center" }}
      >
        {Array.from({ length: 3 }).map((_, i) => (
          <img
            key={i}
            src={secretFront}
            alt={`Secreto ${i + 1}`}
            width={84}
            height={120}
            style={{
              borderRadius: "8px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.18)",
            }}
          />
        ))}
      </div>
      <div
        className="name-tag"
        style={{ transform: `rotate(${innerRot}deg)`, marginTop: 4 }}
      >
        {name}
        {isTurn && " ⭐"}
      </div>
    </div>
  );
}
