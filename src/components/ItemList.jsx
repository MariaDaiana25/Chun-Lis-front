import React, { useState, useEffect } from 'react';
import { createHttpService } from '../services/HttpService';
import { createWSService } from '../services/WSService';
import '../styles/ItemList.css';
import fondo3 from "../assets/papelsangre.jpg";
import { useNavigate } from 'react-router-dom';

const ItemList = () => {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [connectedGameId, setConnectedGameId] = useState(null);
  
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
    wsService.on('player_joined', (data) => {
      console.log('Jugador se unió:', data);
      loadGames(); // Refrescar lista cuando alguien se une
    });

    wsService.on('game_started', (data) => {
      console.log('Partida iniciada:', data);
      loadGames(); // Refrescar lista cuando una partida empieza
    });

    wsService.on('connected', (data) => {
      console.log('Conectado al WebSocket:', data);
    });

    wsService.on('error', (data) => {
      console.error('Error WebSocket:', data);
    });

    return () => {
      wsService.off('player_joined');
      wsService.off('game_started');
      wsService.off('connected');
      wsService.off('error');
    };
  }, [wsService]);

  const loadGames = async () => {
    try {
      setLoading(true);
      setError(null);
      const gamesData = await httpService.getGames();
      setGames(gamesData);
    } catch (err) {
      console.error('Error loading games:', err);
      setError('Error al cargar las partidas');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinGame = async (gameId) => {
    try {
      // Verificar que el jugador esté registrado
      const playerId = localStorage.getItem("player_id");
      if (!playerId) {
        alert('Debes registrarte primero antes de unirte a una partida');
        return;
      }

      // Intentar unirse a la partida
      const response = await httpService.joinGame(gameId);
      
      if (response) {
        // AGREGADO: Marcar que NO es host (se unió a partida existente)
        localStorage.setItem("is_host", "false");
        localStorage.setItem("partida_id", gameId);
        
        // Conexión exitosa - conectar WebSocket para recibir actualizaciones en tiempo real
        wsService.connect(gameId);
        setConnectedGameId(gameId);
        
        // Recargar la lista para mostrar el cambio
        await loadGames();
        
        alert(`Te uniste exitosamente a la partida!`);
        
        navigate(`/lobby/${gameId}`);
      }
    } catch (err) {
      console.error('Error joining game:', err);
      
      // Mostrar error específico del backend
      let errorMessage = 'Error al unirse a la partida';
      if (err.message) {
        errorMessage = err.message;
      }
      
      alert(errorMessage);
    }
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
          <button onClick={loadGames} style={{ marginLeft: '10px' }}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="item-list-container right">
      <ul 
        className="item-list"
        style={{ "--rcover": `url(${fondo3})` }}
      >
        {games.length === 0 ? (
          <li className="list-item">
            <div className="item-content">
              <span className="item-text">No hay partidas disponibles</span>
            </div>
          </li>
        ) : (
          games.map((game) => {
            // Determinar si se puede unir a la partida
            const canJoin = !game.started && game.players.length < game.max_players;
            const gameStatus = game.started ? 'En curso' : 'Esperando jugadores';
            
            return (
              <li key={game.id} className="list-item">
                <div className="item-content">
                  <div className="item-icon">
                    <span>{game.started ? '🎮' : '⏳'}</span>
                  </div>
                  <div className="game-info">
                    <span className="item-text">
                      Partida {game.id.slice(0, 8)}...
                    </span>
                    <span className="game-details">
                      {game.players.length}/{game.max_players} jugadores - {gameStatus}
                    </span>
                    {/* Mostrar nombres de jugadores si los hay */}
                    {game.players.length > 0 && (
                      <span className="players-list">
                        Jugadores: {game.players.join(', ')}
                      </span>
                    )}
                  </div>
                </div>
                
                {/* Botón de unirse solo si la partida acepta jugadores */}
                {canJoin && (
                  <button 
                    className="join-btn"
                    onClick={() => handleJoinGame(game.id)}
                    title="Unirse a esta partida"
                  >
                    Unirse
                  </button>
                )}
                
                {/* Mostrar estado si no se puede unir */}
                {!canJoin && (
                  <span className="game-status">
                    {game.started ? 'En curso' : 'Llena'}
                  </span>
                )}
              </li>
            );
          })
        )}
      </ul>
      
      <div className="list-controls">
        <button 
          onClick={loadGames} 
          className="refresh-btn"
          title="Actualizar lista de partidas"
        >
          🔄 Actualizar
        </button>
        
        {/* Indicador de conexión WebSocket */}
        {connectedGameId && (
          <div className="connection-status">
            🟢 Conectado a partida {connectedGameId.slice(0, 8)}...
          </div>
        )}
      </div>
    </div>
  );
};

export default ItemList;
