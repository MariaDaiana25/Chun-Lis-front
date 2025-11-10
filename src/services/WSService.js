const createWSService = () => {
    let ws = null;
    let isConnected = false;
    let reconnectAttempts = 0;
    const maxReconnectAttempts = 3;
    let reconnectTimeout = null;
    
    const listeners = {};
  
    const emit = (event, data) => {
      if (listeners[event]) {
        listeners[event].forEach(callback => callback(data));
      }
    };
  
    const connect = (gameId) => {
      try {
        if (reconnectTimeout) {
          clearTimeout(reconnectTimeout);
          reconnectTimeout = null;
        }

        if (ws && ws.readyState === WebSocket.OPEN) {
          console.log('WebSocket ya conectado');
          return;
        }

        if (ws) {
          ws.close();
          ws = null;
        }

        const playerName = localStorage.getItem("player_name");
        if (!playerName || playerName.trim() === "") {
          console.error("No player name found in localStorage");
          emit('error', { error: new Error("Player name not found") });
          return;
        }
        
        // CAMBIADO: URL correcta que coincide con tu endpoint /game/ws/
        const wsUrl = `ws://localhost:8000/game/ws/${gameId}?name=${encodeURIComponent(playerName)}`;
        console.log('🔌 Conectando WebSocket a:', wsUrl);
        
        ws = new WebSocket(wsUrl);
        
        ws.onopen = () => {
          isConnected = true;
          reconnectAttempts = 0;
          console.log(`✅ WebSocket conectado a game ${gameId}`);
          emit('connected', { gameId });
        };
        
        ws.onmessage = (event) => {
          try {
            console.log('📨 WebSocket mensaje:', event.data);
            const data = JSON.parse(event.data);
            console.log('📋 Datos parseados:', data);
            // Compatibilidad: usar data.event o data.type como nombre de evento
            const eventName = data.event || data.type;
            if (eventName) {
              console.log(`🎯 Emitiendo evento: ${eventName}`);
              emit(eventName, data);
            } else {
              console.warn('Mensaje WebSocket sin campo event ni type:', data);
            }
          } catch (error) {
            console.error('Error parsing WebSocket message:', error, 'Raw data:', event.data);
          }
        };
        
        ws.onclose = (event) => {
          console.log(`🔌 WebSocket cerrado. Code: ${event.code}, Reason: ${event.reason}, Clean: ${event.wasClean}`);
          isConnected = false;
          ws = null;
          emit('disconnected', { gameId });
          
          if (!event.wasClean && reconnectAttempts < maxReconnectAttempts) {
            reconnectAttempts++;
            const delay = 3000 * reconnectAttempts;
            console.log(`🔄 Reintento ${reconnectAttempts}/${maxReconnectAttempts} en ${delay}ms`);
            
            reconnectTimeout = setTimeout(() => {
              if (gameId) connect(gameId);
            }, delay);
          }
        };
        
        ws.onerror = (event) => {
          emit('error', { error: event });
        };
        
      } catch (error) {
        isConnected = false;
        console.error('❌ Error al crear WebSocket:', error);
        emit('error', { error });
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
      reconnectAttempts = maxReconnectAttempts;
      
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
        reconnectTimeout = null;
      }
      
      if (ws) {
        ws.close(1000, 'Manual disconnect');
        ws = null;
        isConnected = false;
      }
    };

    const send = (message) => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
      } else {
        console.error('❌ WebSocket no conectado para enviar mensaje');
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

  export { createWSService };
  const WSService = createWSService();
  export default WSService;