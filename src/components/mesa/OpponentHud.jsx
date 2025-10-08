import Card from "../Card.jsx";

export default function OpponentHud({ name, rot = 0, isTurn }) {
  const innerRot = -rot;
  return (
    <div className="opp-hud" style={{ border: isTurn ? "3px solid gold" : "none", borderRadius: 12, padding: 4 }}>
      <div className="hand"><Card label="" w={66} h={102} innerRot={innerRot} /></div>
      <div className="secrets" style={{ display:"flex", gap:8, justifyContent:"center" }}>
        {Array.from({ length: 3 }).map((_, i) => (<Card key={i} label="S" w={84} h={120} innerRot={innerRot} />))}
      </div>
      <div className="name-tag" style={{ transform:`rotate(${innerRot}deg)`, marginTop:4 }}>
        {name}{isTurn && " ⭐"}
      </div>
    </div>
  );
}
