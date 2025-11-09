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
    // Solo mostrar logs para peticiones que no sean start-game
    if (!endpoint.includes('/start-game/')) {
      console.log("🌐 Haciendo petición a:", url);
    }

    const response = await fetch(url, finalOptions);

    if (!response.ok) {
      let errorMessage = `Error ${response.status}`;
      let errorData = null;
      try {
        const ct = response.headers.get('content-type');
        if (ct && ct.includes('application/json')) {
          errorData = await response.json();
          // CAMBIADO: Solo mostrar si no es el error conocido de "partida ya comenzada"
          if (!errorData?.detail?.includes("ya ha comenzado")) {
            console.error("❌ Error detallado del servidor:", errorData);
          }
          errorMessage = errorData.detail || errorData.message || errorMessage;
        } else {
          const textError = await response.text();
          console.error("❌ Error texto del servidor:", textError);
          errorMessage = textError || errorMessage;
        }
      } catch { }
      throw new ApiError(errorMessage, response.status, errorData);
    }

    const ct = response.headers.get('content-type');
    if (ct && ct.includes('application/json')) return await response.json();
    return await response.text();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    // Normalize network/unknown errors to ApiError with status 0
    const apiErr = new ApiError(`Error de conexión: ${error.message}`, 0, { originalError: error });
    // If the original error had a status, forward it
    if (error?.status) apiErr.status = error.status;
    throw apiErr;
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
    console.log("🚀 Enviando datos para iniciar partida:");
    console.log("  - game_id:", game_id);
    console.log("  - host_id:", host_id, "tipo:", typeof host_id);

    const bodyData = { host_id: Number(host_id) };
    console.log("📦 Body que se enviará:", bodyData);

    try {
      const response = await makeRequest(`/game/start-game/${game_id}`, {
        method: 'POST',
        body: bodyData,
      });

      console.log("✅ Respuesta del servidor:", response);
      return response;
    } catch (error) {
      // MEJORADO: Manejo más robusto para "partida ya comenzada"
      const errorMessage = error?.message || "";
      const errorDetail = error?.data?.detail || "";
      const errorStatus = error?.status;

      console.log("🔍 Verificando tipo de error:");
      console.log("  - message:", errorMessage);
      console.log("  - detail:", errorDetail);
      console.log("  - status:", errorStatus);

      const isGameAlreadyStarted =
        errorMessage.toLowerCase().includes("ya ha comenzado") ||
        errorDetail.toLowerCase().includes("ya ha comenzado") ||
        errorMessage.includes("La partida ya ha comenzado") ||
        errorDetail.includes("La partida ya ha comenzado") ||
        (errorStatus === 400 && errorDetail.toLowerCase().includes("comenzado"));

      if (isGameAlreadyStarted) {
        console.log("✅ Partida ya iniciada (manejado silenciosamente en apiService)");
        // Crear un error especial que identifique esta situación
        const gameStartedError = new Error("GAME_ALREADY_STARTED");
        gameStartedError.status = error.status;
        gameStartedError.data = error.data;
        gameStartedError.originalMessage = error.message;
        throw gameStartedError;
      }

      // Solo mostrar errores para casos reales
      console.error("❌ Error completo:", error);
      console.error("❌ Error message:", error.message);
      console.error("❌ Error status:", error.status);
      console.error("❌ Error data:", error.data);
      throw error;
    }
  },

  async finishGame({ gameId, playerId }) {
    const response = await makeRequest(`/game/${gameId}/finish-game`, {
      method: 'POST',
      body: {
        playerId: Number(playerId)
      }
    })
    console.log("EL RESPONSE ES ", response);
    return response;
  },

  async quitGame({ gameId, playerId }) {
    const urlConQuery = `/game/${gameId}/leave?player_id=${Number(playerId)}`;
    const response = await makeRequest(urlConQuery, {
      method: 'POST',
      body: null
    })
    console.log("El response de quitGame", response);
    return response;
  },

  async cancelGame({ gameId, playerId }) {
    const endpointPath = API_CONFIG.ENDPOINTS.GAME.FINISH_OWNER(gameId);
    const urlConQuery = `${endpointPath}?host_id=${Number(playerId)}`;

    const response = await makeRequest(urlConQuery, {
      method: 'POST',
      body: null
    })
    console.log("El response de cancelGame", response);
    return response;
  },

  async endTurn({ gameId, playerId }) {
    return makeRequest('/game/end-turn', {
      method: "POST",
      body: {
        game_id: String(gameId),
        player_id: Number(playerId)
      }
    });
  },

  async getTurn(gameId) {
    return makeRequest(`/game/${gameId}/turns`, { method: 'GET' });
  },

  async playSet({ game_id, player_id, card_ids, target_set_index = null, effect_target_player_id = null, effect_secret_index = null }) {
    return makeRequest(API_CONFIG.ENDPOINTS.GAME.PLAY_SET(game_id), {
      method: "POST",
      body: { player_id, card_ids, target_set_index, effect_target_player_id, effect_secret_index },
    });
  },

  async stealSet({ game_id, player_id, target_player_id, set_index }) {
    return makeRequest(`/game/${game_id}/sets/steal`, {
      method: "POST",
      body: { player_id, target_player_id, set_index },
    });
  },

  async getSets({ gameId, playerId }) {
    const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.GAME.SETS(gameId)}`, {
      headers: { "X-Player-Id": playerId != null ? String(playerId) : "" },
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : [];
    if (!res.ok) {
      throw new Error(data?.detail || `${res.status} ${res.statusText}`);
    }
    return data; // arreglo de sets
  },

  async AddCartToSet({ game_id, player_id, card_ids, target_set_index, effect_target_player_id, effect_secret_index }) {
    const isAriadne = Array.isArray(card_ids) && card_ids.length === 1 && card_ids[0] === "Ariadne Oliver";
    
    // Preparar el body con los campos opcionales de efecto
    const body = {
      player_id,
      card_ids,
      target_set_index,
    };
    
    // Agregar parámetros de efecto si están presentes
    if (effect_target_player_id !== undefined && effect_target_player_id !== null) {
      body.effect_target_player_id = effect_target_player_id;
    }
    if (effect_secret_index !== undefined && effect_secret_index !== null) {
      body.effect_secret_index = effect_secret_index;
    }
    
    if (!isAriadne) {
      return makeRequest(API_CONFIG.ENDPOINTS.GAME.PLAY_SET(game_id), {
        method: "POST",
        body,
      });
    }
    else {
      return makeRequest(API_CONFIG.ENDPOINTS.GAME.ADD_TO_SET(game_id), {
        method: "POST",
        body,
      });
    }
  },

  async playEventCard({ gameId, playerId, cardName, extraData = {} }) {
    console.log(`Jugando carta de evento: ${cardName}`);
    // Endpoint: POST /game/{game_id}/events/play-event
    const path = `/game/${gameId}/events/play-event`;

    const bodyData = {
      game_id: String(gameId),
      player_id: Number(playerId),
      event_card_name: cardName,
      extra_data: extraData
    };

    console.log("Enviando body para evento:", bodyData);

    return makeRequest(path, {
      method: 'POST',
      body: bodyData
    });
  },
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
  /** POST /game/take-draft-card  body: { game_id, player_id, draft_index } */
  async takeFromDraft({ gameId, playerId, draftIndex, signal } = {}) {
    return makeRequest('/game/take-draft-card', {
      method: 'POST',
      body: {
        game_id: String(gameId),
        player_id: Number(playerId),
        draft_index: Number(draftIndex),
      },
      signal,
    });
  },
  // Eliminado: takeDiscardCard. Ya no se usa para Look into the ashes.
};

const apiService = { game: gameService, hand: handService, cards: cardService };
export default apiService;
