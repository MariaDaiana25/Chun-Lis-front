// Configuración centralizada del API
const API_CONFIG = {
  BASE_URL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000',
  ENDPOINTS: {
    PLAYER: {
      REGISTER: '/player/register'
<<<<<<< HEAD
=======
    },
    GAME: {
      CREATE: '/game/create',
      JOIN: '/game/join',
      LIST: '/game/list',
      START: '/game/start'
    },
    HAND: {
      GET: '/hand/get',
      DISCARD: '/hand/discard'
>>>>>>> 1d0d5c1b0cbed80c8867205662665870a0772c45
    }
  }
};

export default API_CONFIG;