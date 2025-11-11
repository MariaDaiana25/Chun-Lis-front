import API_CONFIG from '../config/api.js';
import { ApiError } from './playerService.js';

/**
 * Servicio para manejar operaciones con secretos
 */

async function makeRequest(endpoint, options = {}) {
  const url = `${API_CONFIG.BASE_URL}${endpoint}`;
  
  const defaultHeaders = { 'Content-Type': 'application/json' };
  const headers = { ...defaultHeaders, ...(options.headers || {}) };

  let body = options.body;
  if (body != null && typeof body !== 'string' && !(body instanceof FormData)) {
    body = JSON.stringify(body);
  }

  const finalOptions = {
    method: options.method || 'GET',
    headers,
    body,
    signal: options.signal,
  };

  try {
    console.log(`Petición a secretos: ${options.method || 'GET'} ${url}`);
    
    const response = await fetch(url, finalOptions);

    if (!response.ok) {
      let errorMessage = `Error ${response.status}`;
      let errorData = null;
      try {
        const ct = response.headers.get('content-type');
        if (ct && ct.includes('application/json')) {
          errorData = await response.json();
          console.error(' Error del servidor:', errorData);
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } else {
          const textError = await response.text();
          console.error(' Error texto del servidor:', textError);
          errorMessage = textError || errorMessage;
        }
      } catch {}
      throw new ApiError(errorMessage, response.status, errorData);
    }

    const ct = response.headers.get('content-type');
    if (ct && ct.includes('application/json')) {
      const data = await response.json();
      console.log(' Respuesta exitosa:', data);
      return data;
    }
    return await response.text();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const apiErr = new ApiError(`Error de conexión: ${error.message}`, 0, { originalError: error });
    if (error?.status) apiErr.status = error.status;
    throw apiErr;
  }
}

export const secretService = {
  /**
   * Revelar un secreto
   * @param {Object} data
   * @param {number} data.player_id - ID del jugador
   * @param {string} data.game_id - ID de la partida
   * @param {string} data.secret - Secreto a revelar (opcional si se usa secret_index)
   * @param {number} data.secret_index - Índice del secreto a revelar (opcional si se usa secret)
   * @returns {Promise<Object>} Respuesta del servidor
   */
  async reveal({ player_id, game_id, secret, secret_index }) {
    console.log(' Revelando secreto:', { player_id, game_id, secret, secret_index });
    const body = {
      player_id: Number(player_id),
      game_id: String(game_id),
    };
    if (secret != null) body.secret = String(secret);
    if (secret_index != null) body.secret_index = Number(secret_index);
    
    return makeRequest(`/game/${game_id}/secrets/reveal`, {
      method: 'POST',
      body,
      headers: {
        'X-Player-Id': String(player_id)
      }
    });
  },

  /**
   * Ocultar un secreto previamente revelado
   * @param {Object} data
   * @param {number} data.player_id - ID del jugador
   * @param {string} data.game_id - ID de la partida
   * @param {string} data.secret - Secreto a ocultar
   * @returns {Promise<Object>} Respuesta del servidor
   */
  async hide({ player_id, game_id, secret }) {
    console.log(' Ocultando secreto:', { player_id, game_id, secret });
    return makeRequest(`/game/${game_id}/secrets/hide`, {
      method: 'POST',
      body: {
        player_id: Number(player_id),
        game_id: String(game_id),
        secret: String(secret)
      },
      headers: {
        'X-Player-Id': String(player_id)
      }
    });
  },

  /**
   * Robar un secreto de otro jugador
   * @param {Object} data
   * @param {string} data.game_id - ID de la partida
   * @param {string} data.secret - Secreto a robar
   * @param {number} data.destination_player - ID del jugador destino
   * @param {number} data.origin_player - ID del jugador origen
   * @returns {Promise<Object>} Respuesta del servidor
   */
  async steal({ game_id, secret_index, destination_player, origin_player }) {
    console.log('🔥 Robando secreto:', { game_id, secret_index, destination_player, origin_player });
    return makeRequest(`/game/${game_id}/secrets/steal`, {
      method: 'POST',
      body: {
        game_id: String(game_id),
        secret_index: Number(secret_index),
        destination_player: Number(destination_player),
        origin_player: Number(origin_player)
      },
      headers: {
        'X-Player-Id': String(destination_player)  // ← El jugador que ROBA (destination)
      }
    });
  },

  /**
   * Obtener secretos de un jugador
   * @param {string} game_id - ID de la partida
   * @param {number} player_id - ID del jugador
   * @returns {Promise<Object>} Secretos del jugador
   */
  async getSecrets({ game_id, player_id }) {
    console.log(' Obteniendo secretos:', { game_id, player_id });
    return makeRequest(`/game/${game_id}/secretos?player_id=${player_id}`, {
      method: 'GET',
      headers: {
        'X-Player-Id': String(player_id)
      }
    });
  },

  /**
   * Seleccionar un jugador objetivo para realizar una acción
   * @param {Object} data
   * @param {string} data.game_id - ID de la partida
   * @param {number} data.player_id - ID del jugador que realiza la selección
   * @param {number} data.target_id - ID del jugador objetivo
   * @param {number[]} data.detective_cards - IDs de las cartas del set detective (opcional)
   * @returns {Promise<Object>} Respuesta del servidor
   */
  async selectTarget({ game_id, player_id, target_id, detective_card_ids = null }) {
    console.log(' Seleccionando jugador objetivo:', { game_id, player_id, target_id, detective_card_ids });
    const body = {
      game_id: String(game_id),
      player_id: Number(player_id),
      target_id: Number(target_id)
    };
    
    // Solo agregar detective_card_ids si se proporciona
    if (detective_card_ids && detective_card_ids.length > 0) {
      body.detective_card_ids = detective_card_ids;
    }
    
    return makeRequest(`/game/${game_id}/action/select-player`, {
      method: 'POST',
      body,
      headers: {
        'X-Player-Id': String(player_id)
      }
    });
  }
};

export default secretService;
