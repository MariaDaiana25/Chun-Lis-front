import { useState, useEffect } from "react";
import "../styles/Lobby.css";
import { useNavigate, useParams } from "react-router-dom";
import WSService from "../services/WSService.js";
import { gameService } from "../services/apiService.js";

export default function Lobby () {
  const navigate = useNavigate();
  const { gameId } = useParams();
  console.log("gameId recibido en Lobby:", gameId);
  const [players, setPlayers] = useState([]);
  const [count, setCount] = useState(0);
  const [host, setHost] = useState("");
  const [wsStatus, setWsStatus] = useState("Desconectado");

  const maxPlayers = localStorage.getItem("maxPlayer");
  const playerName = localStorage.getItem("player_name");
  const playerId = localStorage.getItem("player_id");

  // AGREGADO: Verificar si el jugador actual es el host
  const isHost = playerName === host || localStorage.getItem("is_host") === "true";

  useEffect(() => {
    if (!gameId) return;

    if (!playerName || !playerId) {
      console.error("❌ Faltan datos del jugador en localStorage");
      navigate("/"); 
      return;
    }

    if (WSService.isConnected) {
      WSService.disconnect();
    }

    const handlePlayerJoined = (data) => {
      console.log("✅ Jugador se unió:", data);
      if (data.players) setPlayers(data.players);
      if (data.count !== undefined) setCount(data.count);
      if (data.host) setHost(data.host);
    };

    const handleGameStarted = (data) => {
      console.log("🎮 ¡Partida iniciada via WebSocket!", data);
      console.log("📊 Datos recibidos:", JSON.stringify(data, null, 2));
      navigate(`/mesa/${gameId}`);
    };

    const handleConnected = () => {
      console.log("✅ WebSocket conectado exitosamente");
      setWsStatus("Conectado");
    };

    const handleDisconnected = () => {
      console.log("⚠️ WebSocket desconectado");
      setWsStatus("Desconectado");
    };

    const handleError = (event) => {
      console.warn("⚠️ WebSocket error (modo offline):", event);
      setWsStatus("Error - Modo Offline");
    };

    const handleGameCancelled = (data) => {
      console.log("Partida cancelada por el host:", data.message);
      navigate("/listarpartida");
    };

    const handlePlayerLeft = (data) => {
      console.log("Jugador abandonó:", data);
      if (data.players) {
        setPlayers(data.players);
        setCount(data.players.length);
      }
    };

    WSService.on('player_joined', handlePlayerJoined);
    WSService.on('game_started', handleGameStarted);
    WSService.on('game_cancelled', handleGameCancelled);
    WSService.on('player_left', handlePlayerLeft);
    WSService.on('connected', handleConnected);
    WSService.on('disconnected', handleDisconnected);
    WSService.on('error', handleError);

    console.log("🚀 Iniciando conexión WebSocket...");
    setWsStatus("Conectando...");
    WSService.connect(gameId);

    return () => {
      WSService.off('player_joined', handlePlayerJoined);
      WSService.off('game_started', handleGameStarted);
      WSService.off('game_cancelled', handleGameCancelled);
      WSService.off('player_left', handlePlayerLeft);
      WSService.off('connected', handleConnected);
      WSService.off('disconnected', handleDisconnected);
      WSService.off('error', handleError);
      WSService.disconnect();
      setWsStatus("Desconectado");
    };
  }, [gameId, navigate]);

const handleSubmitStart = async (e) => {
  e.preventDefault();
  
  // AGREGADO: Verificar que sea el host
  if (!isHost) {
    alert("Solo el host puede iniciar la partida.");
    return;
  }
  
  // Validaciones adicionales
  if (!playerId || playerId === 'null' || playerId === 'undefined') {
    alert("Error: No se encontró ID del jugador. Por favor, regresa al registro.");
    navigate("/");
    return;
  }
  
  if (!gameId) {
    alert("Error: No se encontró ID de la partida.");
    return;
  }
  
  try {
    console.log("🚀 Host iniciando partida...");
    
    // Preparar datos exactamente como los espera el backend
    const requestData = {
      game_id: String(gameId),
      host_id: parseInt(playerId)
    };
    
    const result = await gameService.start(requestData);
    console.log("✅ Partida iniciada exitosamente:", result);
    
    // El WebSocket notificará a todos automáticamente
    
  } catch (error) {
    console.error("❌ Error al iniciar partida:", error);
    
    // Solo mostrar errores que no sean "ya comenzado"
    if (!error.message?.includes("ya ha comenzado")) {
      let errorMessage = "Error al iniciar la partida.";
      if (error.message) {
        errorMessage += "\nDetalle: " + error.message;
      }
      alert(errorMessage + "\n\nPor favor, intenta de nuevo.");
    }
  };
};

  async function FinishHost(e) {
    e.preventDefault();
    console.log("el gameId es ", gameId);
    if (!playerId || playerId === 'null' || playerId === 'undefined') {
      alert("Error: No se encontró ID del jugador. Por favor, regresa al registro.");
      navigate("/");
      return;
    }
    if (!gameId) {
      alert("Error: No se encontró ID de la partida.");
      return;
    }

    try {
      console.log("Host ha cancelado la partida...");
      const result = await gameService.cancelGame({
        gameId: String(gameId),
        playerId: parseInt(playerId),
      });
      console.log("Partida ha sido cancelada exitosamente:", result);
      // El WebSocket notificará a todos automáticamente
    } catch (error) {
      console.error("❌ Error al cancelar partida:", error);
    }
  };

  async function QuitPlayer(e) {
    e.preventDefault();
    if (!playerId || playerId === 'null' || playerId === 'undefined') {
      alert("Error: No se encontró ID del jugador. Por favor, regresa al registro.");
      navigate("/");
      return;
    }
    if (!gameId) {
      alert("Error: No se encontró ID de la partida.");
      return;
    }
    try {
      console.log("un jugador abandono el lobby");
      const result = await gameService.quitGame({
        gameId: String(gameId),
        playerId: parseInt(playerId),
      });
      console.log("el jugador ha abandonado exitosamente:", result);
      navigate('/listarpartida', { replace: true });

    }
    catch (error) {
      console.log("error al abandonar el lobby", error);
    }
  };

  return (
    <div className="lobby-container">
      <h1 className="lobby-title">Lobby de la Partida</h1>
      <h2 className="lobby-title">Jugadores Unidos {count} de {maxPlayers}</h2>
      
      {/* Mostrar jugadores conectados */}
      {players.length > 0 && (
        <div className="players-list" style={{
          marginTop: '20px',
          padding: '16px',
          background: '#f4f6fb',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.05)'
        }}>
          <h3 style={{
            marginBottom: '12px',
            color: '#2d3a4b',
            fontWeight: 'bold',
            fontSize: '18px',
            letterSpacing: '1px'
          }}>
            👥 Jugadores conectados:
          </h3>
          <ul style={{
            listStyle: 'none',
            padding: 0,
            margin: 0
          }}>
            {players.map((player, index) => (
              <li key={index} style={{
                padding: '8px 0',
                borderBottom: index < players.length - 1 ? '1px solid #e0e4ea' : 'none',
                display: 'flex',
                alignItems: 'center',
                fontSize: '16px'
              }}>
                <span style={{
                  fontWeight: player === host ? 'bold' : 'normal',
                  color: player === host ? '#007bff' : '#333'
                }}>
                  {player}
                </span>
                {player === host && (
                  <span style={{
                    marginLeft: '8px',
                    background: '#007bff',
                    color: '#fff',
                    borderRadius: '4px',
                    padding: '2px 8px',
                    fontSize: '12px'
                  }}>
                    Host
                  </span>
                )}
                {player === playerName && (
                  <span style={{
                    marginLeft: '8px',
                    background: '#28a745',
                    color: '#fff',
                    borderRadius: '4px',
                    padding: '2px 8px',
                    fontSize: '12px'
                  }}>
                    Tú
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      
      {/* Solo mostrar botón si es el host */}
      {isHost ? (
        <button className="start-button" onClick={handleSubmitStart} style={{marginTop: '15px'}}>
          Iniciar Partida
        </button>
      ) : (
        <div style={{marginTop: '15px', padding: '10px', textAlign: 'center', background: '#f8f9fa', borderRadius: '4px'}}>
          <p>Esperando a que {host} inicie la partida...</p>
        </div>
      )}

      {isHost ? (
        <button className="finish-button" onClick={FinishHost} style={{marginTop: '15px'}}>
          cancelar partida
        </button>
      ) : (
        <button className="finish-button" onClick={QuitPlayer} style={{marginTop: '15px'}}>
          salir del lobby
        </button>
      )}
    </div>
  );
};