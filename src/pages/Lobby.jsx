import { useState, useEffect } from "react"; // manejos de estado
import "../styles/Lobby.css";    // archivo donde contiene el diseno
import { useNavigate, useParams, useLocation } from "react-router-dom";

import API_CONFIG from "../config/api.js";

export default function Lobby () {

  const navigate = useNavigate();
  const { gameId } = useParams();
  console.log("gameId recibido en Lobby:", gameId);
  const [players, setPlayers] = useState([]); // lista de jugadores
  const [socket, setSocket] = useState(null);
  const [count, setCount] = useState(0);
  const [host, setHost] = useState("");

  const maxPlayers = localStorage.getItem("maxPlayer");

  console.log("Máx jugadores en la partida:", maxPlayers);

  // Estado inicial del lobby (HTTP)
    useEffect(() => {
  const playersName = localStorage.getItem("player_name") || "Anon";
  const ws = new WebSocket(`ws://127.0.0.1:8000/game/ws/${gameId}?name=${playersName}`);

  ws.onopen = () => console.log("✅ WS conectado");

  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    // acá podés actualizar estado con lo que mande el backend
    if (data.event === "player_joined") {
        setPlayers(data.players);
        setCount(data.count);
        setHost(data.host);
      }
      console.log("Mensaje WS:", data);
    if (data.event === "game_started") {
      console.log("Partida iniciada, redirigiendo a la mesa...");
      navigate("/mesa");  // redirige a todos los jugadores
  }
  };
  ws.onerror = (err) => console.error("❌ Error WS:", err);
  ws.onclose = () => console.log("⚠️ WS cerrado");
  
  setSocket(ws);
  
  return () => ws.close();
}, [gameId]);

const handleSubmit = (e) => {
  e.preventDefault();
  const playerName = localStorage.getItem("player_name");
  console.log("playerName:", JSON.stringify(playerName));
  console.log("host:", JSON.stringify(host));
  // Avisamos al backend que queremos empezar la partida
  if (socket) {
    socket.send(JSON.stringify({ type: "START_GAME" }));
    navigate("/mesa");
  }
  };

  return (
    <form onSubmit={handleSubmit} >
        <div className="lobby-container">
            <h1 className="lobby-title">Lobby de la Partida</h1>
            <h2 className="lobby-title"> Jugadores Unidos {count} de {maxPlayers}</h2>
            <button className="start-button" type="button" onClick={handleSubmit}>
                Iniciar Partida
            </button>
        </div>
    </form>
  );
};