const createWSService = () => {
    let ws = null;
    let isConnected = false;
    // CORREGIDA: URL base para WebSocket debe apuntar al backend
    const wsBaseUrl = import.meta.env.VITE_WS_URI || 'ws://localhost:8000/game/ws';
    const listeners = {};
  
    const emit = (event, data) => {
      if (listeners[event]) {
        listeners[event].forEach(callback => callback(data));
      }
    };
  
    // MODIFICADA: Ahora acepta un game_id para conectarse a una partida específica
    const connect = (gameId) => {
      try {
        const wsUrl = `${wsBaseUrl}/${gameId}`;
        ws = new WebSocket(wsUrl);
        
        ws.onopen = () => {
          isConnected = true;
          console.log(`WebSocket connected to game ${gameId}`);
          emit('connected', { gameId });
        };
        
        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            emit(data.type, data.payload);
          } catch (error) {
            console.error('Error parsing WebSocket message:', error);
          }
        };
        
        ws.onclose = () => {
          console.log('WebSocket disconnected');
          isConnected = false;
          emit('disconnected', { gameId });
          // Reintentar conexión después de 3 segundos
          setTimeout(() => {
            if (gameId) connect(gameId);
          }, 3000);
        };
        
        ws.onerror = (error) => {
          isConnected = false;
          console.error('WebSocket error:', error);
          emit('error', { error });
        };
      } catch (error) {
        isConnected = false;
        console.error('Failed to connect to WebSocket:', error);
      }
    };
  
    const on = (event, callback) => {
      if (!listeners[event]) {
        listeners[event] = [];
      }
      listeners[event].push(callback);
    };
  
    const off = (event, callback) => {
      if (listeners[event]) {
        listeners[event] = listeners[event].filter(cb => cb !== callback);
      }
    };
  
    const disconnect = () => {
      if (ws) {
        ws.close();
        ws = null;
        isConnected = false;
      }
    };

    const send = (message) => {
      if (ws && isConnected) {
        ws.send(JSON.stringify(message));
      } else {
        console.error('WebSocket not connected');
      }
    };
  
    return {
      get isConnected() { return isConnected; },
      connect,
      on,
      off,
      disconnect,
      send
    };
  };

  export {
    createWSService
  };