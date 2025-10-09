import React, { useState, useEffect, useMemo } from "react";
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

  // instanciar servicios solo una vez
  const httpService = useMemo(() => createHttpService(), []);
  const wsService = useMemo(() => createWSService(), []);
  const navigate = useNavigate();

  // cargar y refrescar cada 10s (sin botón)
  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      try {
        if (!isMounted) return;
        setLoading(true);
        setError(null);
        const data = await httpService.getGames();
        if (!isMounted) return;
        setGames(data);
      } catch (e) {
        console.error("Error loading games:", e);
        if (isMounted) setError("Error al cargar las partidas");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    load();
    const interval = setInterval(load, 10000);

    return () => {
      isMounted = false;
      clearInterval(interval);
      if (connectedGameId) wsService.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [httpService, wsService, connectedGameId]);

  // refresco por eventos de WS
  useEffect(() => {
    const refresh = async () => {
      try {
        setLoading(true);
        const data = await httpService.getGames();
        setGames(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };

    wsService.on("player_joined", refresh);
    wsService.on("game_started", refresh);
    wsService.on("connected", (d) => console.log("WS conectado:", d));
    wsService.on("error", (e) => console.error("WS error:", e));

    return () => {
      wsService.off("player_joined");
      wsService.off("game_started");
      wsService.off("connected");
      wsService.off("error");
    };
  }, [httpService, wsService]);

  const handleJoinGame = async (gameId) => {
    try {
      const playerId = localStorage.getItem("player_id");
      if (!playerId) {
        alert("Debes registrarte primero antes de unirte a una partida");
        return;
      }

      const response = await httpService.joinGame(gameId);
      if (response) {
        localStorage.setItem("is_host", "false");
        localStorage.setItem("partida_id", gameId);

        wsService.connect(gameId);
        setConnectedGameId(gameId);

        alert("¡Te uniste exitosamente a la partida!");
        navigate(`/lobby/${gameId}`);
      }
    } catch (err) {
      console.error("Error joining game:", err);
      alert(err?.message || "Error al unirse a la partida");
    }
  };

  if (loading) {
    return (
      <div className="item-list-container">
        <div className="loading">Cargando partidas...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="item-list-container">
        <div className="error">{error}</div>
      </div>
    );
  }

  return (
    <div className="item-list-container">
      <ul className="item-list" style={{ "--rcover": `url(${fondo3})` }}>
        {games.length === 0 ? (
          <li className="list-item">
            <div className="item-content">
              <span className="item-text">No hay partidas disponibles</span>
            </div>
          </li>
        ) : (
          games.map((game) => {
            const canJoin = !game.started && game.players.length < game.max_players;
            const gameStatus = game.started ? "En curso" : "Esperando jugadores";

            return (
              <li key={game.id} className="list-item">
                <div className="item-content">
                  <div className="item-icon">
                    <span>{game.started ? "🎮" : "⏳"}</span>
                  </div>
                  <div className="game-info">
                    <span className="item-text">Partida {game.id.slice(0, 8)}...</span>
                    <span className="game-details">
                      {game.players.length}/{game.max_players} jugadores - {gameStatus}
                    </span>
                    {game.players.length > 0 && (
                      <span className="players-list">
                        Jugadores: {game.players.join(", ")}
                      </span>
                    )}
                  </div>
                </div>

                {canJoin ? (
                  <button
                    className="join-btn"
                    onClick={() => handleJoinGame(game.id)}
                    title="Unirse a esta partida"
                  >
                    Unirse
                  </button>
                ) : (
                  <span className="game-status">{game.started ? "En curso" : "Llena"}</span>
                )}
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
};

export default ItemList;
