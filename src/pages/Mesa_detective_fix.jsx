// Fragmento para reemplazar en Mesa.jsx líneas 541-567

      // Determinar tipo de detective
      if (DETECTIVES_REVEAL_SECRET.includes(detectiveName)) {
        // Tipo 1: Revelar secreto específico (no revelado)
        setPendingDetectivePlay({ 
          cardIds: serverIds, 
          detectiveType: 'reveal-secret',
          detectiveName 
        });
        setDetectiveMessage("Selecciona un secreto NO revelado de un rival para revelar");
      } else if (DETECTIVES_SELECT_PLAYER.includes(detectiveName)) {
        // Tipo 2: Seleccionar jugador (él elige qué revelar)
        setPendingDetectivePlay({ 
          cardIds: serverIds, 
          detectiveType: 'select-player',
          detectiveName 
        });
        setDetectiveMessage("Selecciona un jugador rival para que revele un secreto de su eleccion");
      } else if (DETECTIVES_HIDE_SECRET.includes(detectiveName)) {
        // Tipo 3: Ocultar secreto ya revelado (Parker Pyne)
        setPendingDetectivePlay({ 
          cardIds: serverIds, 
          detectiveType: 'hide-secret',
          detectiveName 
        });
        setDetectiveMessage("Selecciona un secreto YA REVELADO de cualquier jugador para ocultarlo");
      } else {
        // Ariadne Oliver u otros
        setPendingDetectivePlay({ 
          cardIds: serverIds, 
          detectiveType: 'other',
          detectiveName 
        });
        setDetectiveMessage("Detective detectado");
      }
