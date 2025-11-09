import React, { useState, useEffect } from "react";
import { createHttpService } from "../services/HttpService";
import { createWSService } from "../services/WSService";
import "../styles/ItemList.css";
import fondo3 from "../assets/papelsangre.jpg";
import { useNavigate } from "react-router-dom";

const ItemList = () => {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [connectedGameId, setConnectedGameId] = useState(null);
  
  // Estados para el modal de contraseña
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [selectedGameId, setSelectedGameId] = useState(null);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const httpService = createHttpService();
  const wsService = createWSService();
  const navigate = useNavigate();

  // Cargar partidas al montar el componente
  useEffect(() => {
    loadGames();

    // Actualizar lista cada 10 segundos
    const interval = setInterval(loadGames, 10000);

    return () => {
      clearInterval(interval);
      if (connectedGameId) {
        wsService.disconnect();
      }
    };
  }, [connectedGameId]);

  // Configurar WebSocket listeners
  useEffect(() => {
    wsService.on("player_joined", (data) => {
      console.log("Jugador se unió:", data);
      loadGames(); // Refrescar lista cuando alguien se une
    });

    wsService.on("game_started", (data) => {
      console.log("Partida iniciada:", data);
      loadGames(); // Refrescar lista cuando una partida empieza
    });

    wsService.on("connected", (data) => {
      console.log("Conectado al WebSocket:", data);
    });

    wsService.on("error", (data) => {
      console.error("Error WebSocket:", data);
    });

    return () => {
      wsService.off("player_joined");
      wsService.off("game_started");
      wsService.off("connected");
      wsService.off("error");
    };
  }, [wsService]);

  const loadGames = async () => {
    try {
      setLoading(true);
      setError(null);
      const gamesData = await httpService.getGames();
      setGames(gamesData);
    } catch (err) {
      console.error("Error loading games:", err);
      setError("Error al cargar las partidas");
    } finally {
      setLoading(false);
    }
  };

  const handleJoinGame = async (gameId, password = null) => {
    try {
      // Verificar que el jugador esté registrado
      const playerId = localStorage.getItem("player_id");
      if (!playerId) {
        alert("Debes registrarte primero antes de unirte a una partida");
        return;
      }

      // Intentar unirse a la partida
      const response = await httpService.joinGame(gameId, password);

      if (response) {
        // AGREGADO: Marcar que NO es host (se unió a partida existente)
        localStorage.setItem("is_host", "false");
        localStorage.setItem("partida_id", gameId);

        // Conexión exitosa - conectar WebSocket para recibir actualizaciones en tiempo real
        wsService.connect(gameId);
        setConnectedGameId(gameId);

        // Recargar la lista para mostrar el cambio
        await loadGames();

        // Cerrar modal si estaba abierto
        setShowPasswordModal(false);
        setPasswordInput("");
        setPasswordError("");

        navigate(`/lobby/${gameId}`);
      }
    } catch (err) {
      console.error("Error joining game:", err);

      // Mostrar error específico del backend
      let errorMessage = "Error al unirse a la partida";
      if (err.message) {
        errorMessage = err.message;
      }

      // Si el error indica que requiere contraseña, abrir el modal
      if (!showPasswordModal && (
        err.message.includes("requiere contraseña") || 
        err.message.includes("Esta partida requiere contraseña")
      )) {
        // Buscar el game para abrir el modal
        const game = games.find(g => g.id === gameId);
        if (game) {
          setSelectedGameId(gameId);
          setShowPasswordModal(true);
          setPasswordError("");
          return; // No mostrar alert
        }
      }

      // Si es error de contraseña incorrecta y el modal está abierto, mostrar en el modal
      if (showPasswordModal && (
        err.message.includes("contraseña") || 
        err.message.includes("Contraseña")
      )) {
        setPasswordError(errorMessage);
      } else {
        alert(errorMessage);
      }
    }
  };

  const handleJoinClick = (game) => {
    // Si la partida tiene contraseña, mostrar modal directamente
    if (game.password) {
      setSelectedGameId(game.id);
      setShowPasswordModal(true);
      setPasswordError("");
    } else {
      // Si no tiene contraseña, unirse directamente
      handleJoinGame(game.id);
    }
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (!passwordInput.trim()) {
      setPasswordError("Debes ingresar una contraseña");
      return;
    }
    handleJoinGame(selectedGameId, passwordInput);
  };

  const handleCloseModal = () => {
    setShowPasswordModal(false);
    setSelectedGameId(null);
    setPasswordInput("");
    setPasswordError("");
  };

  if (loading) {
    return (
      <div className="item-list-container right">
        <div className="loading">Cargando partidas...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="item-list-container right">
        <div className="error">
          {error}
          <button onClick={loadGames} style={{ marginLeft: "10px" }}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="item-list-container right">
      <ul className="item-list" style={{ "--rcover": `url(${fondo3})` }}>
        {games.length === 0 ? (
          <li className="list-item">
            <div className="item-content">
              <span className="item-text">No hay partidas disponibles</span>
            </div>
          </li>
        ) : (
          games.map((game) => {
            // Determinar si se puede unir a la partida
            const canJoin =
              !game.started && game.players.length < game.max_players;
            const gameStatus = game.started
              ? "En curso"
              : "Esperando jugadores";

            return (
              <li key={game.id} className="list-item">
                <div className="item-content">
                  <div className="item-icon">
                    <span>{game.started ? "🎮" : "⏳"}</span>
                  </div>
                  <div className="game-info">
                    <span className="item-text">
                      Partida {game.id.slice(0, 8)}... {game.password && "🔒"}
                    </span>
                    <span className="game-details">
                      {game.players.length}/{game.max_players} jugadores -{" "}
                      {gameStatus}
                    </span>
                    {/* Mostrar nombres de jugadores si los hay */}
                    {game.players.length > 0 && (
                      <span className="players-list">
                        Jugadores: {game.players.join(", ")}
                      </span>
                    )}
                  </div>
                </div>

                {/* Botón de unirse solo si la partida acepta jugadores */}
                {canJoin && (
                  <button
                    className="join-btn"
                    onClick={() => handleJoinClick(game)}
                    title="Unirse a esta partida"
                  >
                    Unirse
                  </button>
                )}

                {/* Mostrar estado si no se puede unir */}
                {!canJoin && (
                  <span className="game-status">
                    {game.started ? "En curso" : "Llena"}
                  </span>
                )}
              </li>
            );
          })
        )}
      </ul>

      <div className="list-controls">
        {/* Indicador de conexión WebSocket */}
        {connectedGameId && (
          <div className="connection-status">
            🟢 Conectado a partida {connectedGameId.slice(0, 8)}...
          </div>
        )}
      </div>

      {/* Modal de contraseña */}
      {showPasswordModal && (
        <div 
          className="password-modal-overlay"
          onClick={handleCloseModal}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000
          }}
        >
          <div 
            className="password-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#2a1810',
              border: '2px solid #8b0000',
              borderRadius: '10px',
              padding: '30px',
              maxWidth: '400px',
              width: '90%',
              boxShadow: '0 4px 20px rgba(139, 0, 0, 0.5)'
            }}
          >
            <h3 style={{ color: '#d4af37', marginBottom: '20px', textAlign: 'center' }}>
              Partida Privada
            </h3>
            <form onSubmit={handlePasswordSubmit}>
              <p style={{ color: '#e6d5c3', marginBottom: '15px' }}>
                Esta partida requiere contraseña para unirse
              </p>
              <input
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Ingresa la contraseña"
                autoFocus
                style={{
                  width: '100%',
                  padding: '10px',
                  marginBottom: '10px',
                  border: '2px solid #8b0000',
                  borderRadius: '5px',
                  backgroundColor: '#1a0f0a',
                  color: '#e6d5c3',
                  fontSize: '16px'
                }}
              />
              {passwordError && (
                <p style={{ color: '#ff4444', marginBottom: '10px', fontSize: '14px' }}>
                  {passwordError}
                </p>
              )}
              <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  style={{
                    flex: 1,
                    padding: '10px',
                    backgroundColor: '#4a2a1a',
                    color: '#e6d5c3',
                    border: '2px solid #8b0000',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    fontSize: '16px'
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{
                    flex: 1,
                    padding: '10px',
                    backgroundColor: '#8b0000',
                    color: '#d4af37',
                    border: '2px solid #d4af37',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    fontSize: '16px',
                    fontWeight: 'bold'
                  }}
                >
                  Unirse
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ItemList;
