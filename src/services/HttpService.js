const createHttpService = () => {
  const baseUrl = import.meta.env.VITE_SERVER_URI || 'http://localhost:8000';

  const request = async (endpoint, options = {}) => {
    const url = `${baseUrl}${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);
      
      if (!response.ok) {
        let errorMessage = `HTTP error! status: ${response.status}`;
        try {
          const errorData = await response.json();
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } catch {
          // Si no se puede parsear como JSON, usar mensaje por defecto
        }
        throw new Error(errorMessage);
      }
      
      return await response.json();
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  };

  // Obtener lista de partidas
  const getGames = async () => {
    return request('/game/list-games');
  };

  // FUNCIÓN CORREGIDA: Ahora envía player_id en lugar de player_name y acepta contraseña opcional
  const joinGame = async (gameId, password = null) => {
    // CAMBIO CRÍTICO: Usar player_id del localStorage en lugar de player_name
    const playerId = localStorage.getItem("player_id");
    
    if (!playerId) {
      throw new Error("No hay jugador registrado. Debes registrarte primero.");
    }

    const body = {
      game_id: gameId,
      player_id: parseInt(playerId)
    };

    // Agregar contraseña solo si se proporciona
    if (password !== null) {
      body.password = password;
    }

    return request('/game/join-game', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  };

  // Crear una partida
  const createGame = async (maxPlayers, isPrivate = false) => {
    const params = new URLSearchParams({
      max_players: maxPlayers.toString(),
      private: isPrivate.toString()
    });
    
    return request(`/game/create-game?${params}`, {
      method: 'POST'
    });
  };

  return {
    getGames,
    joinGame,
    createGame
  };
};

export {
  createHttpService
};
