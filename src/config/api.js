// Configuración centralizada del API
const API_CONFIG = {
  BASE_URL: import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000",
  ENDPOINTS: {
    PLAYER: {
      REGISTER: "/player/register",
    },
    GAME: {
      CREATE: "/game/create",
      JOIN: "/game/join",
      LIST: "/game/list",
      START: "/game/start",
    },
    HAND: {
      GET: "/hand/get",
      DISCARD: "/hand/discard",
    },
  },
};

export default API_CONFIG;