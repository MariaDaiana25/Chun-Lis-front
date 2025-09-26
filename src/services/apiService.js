import API_CONFIG from '../config/api.js';
import { ApiError } from './playerService.js';

// Función helper para hacer peticiones HTTP (reutilizada)
async function makeRequest(endpoint, options = {}) {
  const url = `${API_CONFIG.BASE_URL}${endpoint}`;
  
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  const finalOptions = {
    ...defaultOptions,
    ...options,
    headers: {
      ...defaultOptions.headers,
      ...(options.headers || {}),
    },
  };

  try {
    const response = await fetch(url, finalOptions);
    
    if (!response.ok) {
      let errorMessage = `Error ${response.status}`;
      let errorData = null;
      
      try {
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          errorData = await response.json();
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } else {
          errorMessage = await response.text() || errorMessage;
        }
      } catch {
        // Si no se puede parsear el error, usar el mensaje por defecto
      }
      
      throw new ApiError(errorMessage, response.status, errorData);
    }

    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      return await response.json();
    }
    
    return await response.text();
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    
    throw new ApiError(
      `Error de conexión: ${error.message}`, 
      0, 
      { originalError: error }
    );
  }
}

// Servicio para operaciones relacionadas con juegos
export const gameService = {
  /**
   * Crear un nuevo juego
   * @param {Object} gameData - Datos del juego
   * @param {number} gameData.host_id - ID del jugador anfitrión
   * @param {number} gameData.max_players - Número máximo de jugadores
   * @returns {Promise<Object>} Datos del juego creado
   */
  async create(gameData) {
    return await makeRequest(API_CONFIG.ENDPOINTS.GAME.CREATE, {
      method: 'POST',
      body: JSON.stringify(gameData),
    });
  },

  /**
   * Unirse a un juego existente
   * @param {Object} joinData - Datos para unirse
   * @param {string} joinData.game_id - ID del juego
   * @param {string} joinData.player_name - Nombre del jugador
   * @returns {Promise<Object>} Estado del juego actualizado
   */
  async join(joinData) {
    return await makeRequest(API_CONFIG.ENDPOINTS.GAME.JOIN, {
      method: 'POST',
      body: JSON.stringify(joinData),
    });
  },

  /**
   * Obtener lista de juegos disponibles
   * @returns {Promise<Array>} Lista de juegos
   */
  async list() {
    return await makeRequest(API_CONFIG.ENDPOINTS.GAME.LIST, {
      method: 'GET',
    });
  },

  /**
   * Iniciar un juego
   * @param {Object} startData - Datos para iniciar
   * @param {number} startData.host_id - ID del anfitrión
   * @returns {Promise<Object>} Estado del juego iniciado
   */
  async start(startData) {
    return await makeRequest(API_CONFIG.ENDPOINTS.GAME.START, {
      method: 'POST',
      body: JSON.stringify(startData),
    });
  },
};

// Servicio para operaciones relacionadas con manos de cartas
export const handService = {
  /**
   * Obtener la mano del jugador
   * @param {number} playerId - ID del jugador
   * @param {string} gameId - ID del juego
   * @returns {Promise<Object>} Mano del jugador
   */
  async get(playerId, gameId) {
    const params = new URLSearchParams({
      player_id: playerId.toString(),
      game_id: gameId,
    });
    
    return await makeRequest(`${API_CONFIG.ENDPOINTS.HAND.GET}?${params}`, {
      method: 'GET',
    });
  },

  /**
   * Descartar cartas
   * @param {Object} discardData - Datos del descarte
   * @param {number} discardData.player_id - ID del jugador
   * @param {string} discardData.game_id - ID del juego
   * @param {string[]} discardData.card_ids - IDs de las cartas a descartar
   * @returns {Promise<Object>} Resultado del descarte
   */
  async discard(discardData) {
    return await makeRequest(API_CONFIG.ENDPOINTS.HAND.DISCARD, {
      method: 'POST',
      body: JSON.stringify(discardData),
    });
  },
};

// Servicio principal que exporta todos los servicios
const apiService = {
  game: gameService,
  hand: handService,
};

export default apiService;