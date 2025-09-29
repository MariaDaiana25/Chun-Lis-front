// Configuración centralizada del API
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
      START: "/game/start",
    },
    HAND: {
      GET: "/hand/get",
      DISCARD: "/hand/discard",
    },
    LOBBY: {
      STATE: (gameId) => `/game/lobby/${gameId}`,
      WS: (gameId) => `ws://127.0.0.1:8000/game/ws/${gameId}`,
    },
  },
};

export default API_CONFIG;