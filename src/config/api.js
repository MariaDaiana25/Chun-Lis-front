const API_CONFIG = {
  BASE_URL: import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000",
  ENDPOINTS: {
    PLAYER: {
      REGISTER: "/player/register",
    },
    GAME: {
      CREATE: "/game/create-game",
      JOIN: "/game/join-game",
      LIST: "/game/list-games",
      START: "/game/start-game/{game_id}",   // ← usa {game_id}
      QUIT_GUEST: (gameId) => `/game/${gameId}/leave`,
      FINISH_OWNER: (gameId) => `/game/${gameId}/cancel`,
      END_TURN: "/game/end-turn",
      SETS: (gameId) => `/game/${gameId}/sets`,
      PLAY_SET: (game_id) => `/game/${game_id}/play/set`,
      ADD_TO_SET: (game_id) => `/game/${game_id}/play/ariadne`,
    },
    HAND: {
      GET: "/game/{game_id}/players/{player_id}/cards",
      DISCARD: "/game/discard-card",
    },
    CARDS: {
      DRAW_FROM_DECK: (gameId) => `/game/${gameId}/deck/draw`,
      DRAW_SPECIFIC: "/game/draw-card",
    },
    // Endpoints de secretos
    SECRETS: {
      GET: (gameId, playerId) => `/game/${gameId}/secretos?player_id=${playerId}`,
      REVEAL: (gameId) => `/game/${gameId}/secrets/reveal`,
      HIDE: (gameId) => `/game/${gameId}/secrets/hide`,
      STEAL: (gameId) => `/game/${gameId}/secrets/steal`,
    },
    LOBBY: {
      STATE: (gameId) => `/game/lobby/${gameId}`,
      WS: (gameId) => `ws://127.0.0.1:8000/game/ws/${gameId}`,
    },
  },
};

export default API_CONFIG;
