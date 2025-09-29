import API_CONFIG from '../config/api.js';
import { ApiError } from './playerService.js';

/* ========== fetch helper con stringify automático ========== */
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
    const response = await fetch(url, finalOptions);

    if (!response.ok) {
      let errorMessage = `Error ${response.status}`;
      let errorData = null;
      try {
        const ct = response.headers.get('content-type');
        if (ct && ct.includes('application/json')) {
          errorData = await response.json();
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } else {
          errorMessage = (await response.text()) || errorMessage;
        }
      } catch {}
      throw new ApiError(errorMessage, response.status, errorData);
    }

    const ct = response.headers.get('content-type');
    if (ct && ct.includes('application/json')) return await response.json();
    return await response.text();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(`Error de conexión: ${error.message}`, 0, { originalError: error });
  }
}

/* ================= GAME ================= */
export const gameService = {
  async create(gameData) {
    return makeRequest(API_CONFIG.ENDPOINTS.GAME.CREATE, {
      method: 'POST',
      body: gameData,
    });
  },

  async join(joinData) {
    return makeRequest(API_CONFIG.ENDPOINTS.GAME.JOIN, {
      method: 'POST',
      body: joinData,
    });
  },

  async list() {
    return makeRequest(API_CONFIG.ENDPOINTS.GAME.LIST, { method: 'GET' });
  },

  // POST /game/start-game/{game_id}  body: { host_id }
  async start({ game_id, host_id }) {
    const templ = API_CONFIG.ENDPOINTS.GAME.START; // '/game/start-game/{game_id}'
    const path = templ.replace('{game_id}', encodeURIComponent(String(game_id)));
    return makeRequest(path, {
      method: 'POST',
      body: { host_id: Number(host_id) }, // ← requerido por tu back
    });
  },

  async endTurn({ gameId, playerId }) {
    return makeRequest(`/partidas/${gameId}/jugadores/${playerId}/terminar-turno`, {
      method: "POST",
    });
  },

  async getTurn(gameId) {
  return makeRequest(`/game/${gameId}/turns`, { method: 'GET' });
}

};

/* ================= HANDS ================= */
export const handService = {
  /** GET /game/{game_id}/players/{player_id}/cards */
  async get(playerId, gameId) {
    const path = API_CONFIG.ENDPOINTS.HAND.GET
      .replace('{game_id}', encodeURIComponent(String(gameId)))
      .replace('{player_id}', encodeURIComponent(Number(playerId)));
    return makeRequest(path, { method: 'GET' });
  },

  /** POST /game/discard-card */
  async discard({ gameId, playerId, cards, card_ids, signal }) {
    const ids = (card_ids ?? cards ?? []).map((v) =>
      v && typeof v === 'object' ? String(v.id) : String(v)
    );
    return makeRequest(API_CONFIG.ENDPOINTS.HAND.DISCARD, {
      method: 'POST',
      body: { game_id: String(gameId), player_id: Number(playerId), card_ids: ids },
      signal,
    });
  },
};

/* ================= CARDS ================= */
export const cardService = {
  /** POST /game/{game_id}/deck/draw  body: { player_id } */
  async drawFromDeck({ gameId, playerId, signal }) {
    const path = API_CONFIG.ENDPOINTS.CARDS.DRAW_FROM_DECK(String(gameId));
    return makeRequest(path, {
      method: 'POST',
      body: { player_id: Number(playerId) }, // SOLO player_id
      signal,
    });
  },
};

const apiService = { game: gameService, hand: handService, cards: cardService };
export default apiService;
