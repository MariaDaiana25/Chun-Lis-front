import API_CONFIG from '../config/api.js';

// Clase para manejar errores de API
export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// Función helper para hacer peticiones HTTP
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
    
    // Error de red u otro tipo de error
    throw new ApiError(
      `Error de conexión: ${error.message}`, 
      0, 
      { originalError: error }
    );
  }
}

// Servicio para operaciones relacionadas con jugadores
export const playerService = {
  /**
   * Registra un nuevo jugador
   * @param {Object} playerData - Datos del jugador
   * @param {string} playerData.name - Nombre del jugador
   * @param {string} playerData.birthdate - Fecha de nacimiento (YYYY-MM-DD)
   * @param {string} [playerData.avatar] - URL del avatar (opcional)
   * @returns {Promise<Object>} Datos del jugador registrado
   */
  async register(playerData) {
    return await makeRequest(API_CONFIG.ENDPOINTS.PLAYER.REGISTER, {
      method: 'POST',
      body: JSON.stringify(playerData),
    });
  },
};

export default playerService;