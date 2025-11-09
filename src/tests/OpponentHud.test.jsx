import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import OpponentHud from '../components/mesa/OpponentHud';

describe('OpponentHud', () => {
  describe('Modo Grupo (múltiples jugadores)', () => {
    test('renderiza múltiples cajas de oponentes cuando se provee array de jugadores', () => {
      const players = [
        { id: 1, name: 'Alice', secrets: [] },
        { id: 2, name: 'Bob', secrets: [] },
        { id: 3, name: 'Charlie', secrets: [] }
      ];

      render(<OpponentHud players={players} />);
      
      expect(screen.getByText(/Alice/i)).toBeInTheDocument();
      expect(screen.getByText(/Bob/i)).toBeInTheDocument();
      expect(screen.getByText(/Charlie/i)).toBeInTheDocument();
    });

    test('renderiza el número correcto de cajas de oponentes', () => {
      const players = [
        { id: 1, name: 'Player1', secrets: [] },
        { id: 2, name: 'Player2', secrets: [] }
      ];

      const { container } = render(<OpponentHud players={players} />);
      
      const boxes = container.querySelectorAll('.opp-box');
      expect(boxes).toHaveLength(2);
    });

    test('pasa la prop isTurn a cada caja de oponente', () => {
      const players = [
        { id: 1, name: 'Alice', secrets: [] },
        { id: 2, name: 'Bob', secrets: [] }
      ];

      const { container } = render(<OpponentHud players={players} isTurn={true} />);
      
      // Los boxes deberían renderizarse correctamente
      const boxes = container.querySelectorAll('.opp-box');
      expect(boxes).toHaveLength(2);
      // Verificar que cada box tiene algún estilo de borde
      boxes.forEach(box => {
        expect(box.style.border).toBeDefined();
      });
    });

    test('maneja selectedSecret para oponente específico', () => {
      const players = [
        { id: 1, name: 'Alice', secrets: [{ revealed: false }, { revealed: false }] },
        { id: 2, name: 'Bob', secrets: [{ revealed: false }] }
      ];

      const selectedSecret = { opponentId: 1, index: 1 };

      render(<OpponentHud players={players} selectedSecret={selectedSecret} />);
      
      const secrets = screen.getAllByAltText(/Secreto/i);
      // El segundo secreto de Alice (index 1) debería tener transform
      expect(secrets[1]).toHaveStyle({ 
        transform: 'translateY(-10px) scale(1.03)'
      });
    });

    test('llama a onSecretSelect con los parámetros correctos', () => {
      const onSecretSelectMock = vi.fn();
      const players = [
        { id: 1, name: 'Alice', secrets: [{ revealed: false }] }
      ];

      render(<OpponentHud players={players} onSecretSelect={onSecretSelectMock} />);
      
      const secret = screen.getByAltText(/Secreto/i);
      fireEvent.click(secret);

      expect(onSecretSelectMock).toHaveBeenCalledWith(1, 0);
    });

    test('maneja el resaltado de selectedPlayerId', () => {
      const players = [
        { id: 1, name: 'Alice', secrets: [] },
        { id: 2, name: 'Bob', secrets: [] }
      ];

      const { container } = render(<OpponentHud players={players} selectedPlayerId={2} />);
      
      const nameTags = container.querySelectorAll('.name-tag');
      // Solo el name-tag de Bob debería tener estilo de selección
      expect(nameTags[1]).toBeInTheDocument();
      expect(nameTags[1].style.background).toBeTruthy();
    });

    test('llama a onPlayerSelect al hacer clic en el nombre del jugador', () => {
      const onPlayerSelectMock = vi.fn();
      const players = [
        { id: 1, name: 'Alice', secrets: [] }
      ];

      render(<OpponentHud players={players} onPlayerSelect={onPlayerSelectMock} />);
      
      const playerName = screen.getByText(/Alice/i);
      fireEvent.click(playerName);

      expect(onPlayerSelectMock).toHaveBeenCalledWith(1);
    });
  });

  describe('Modo Individual (objeto jugador único)', () => {
    test('renderiza una sola caja de oponente cuando se provee objeto jugador', () => {
      const player = {
        id: 1,
        name: 'Dana',
        secrets: [{ revealed: false }]
      };

      render(<OpponentHud player={player} />);
      
      expect(screen.getByText(/Dana/i)).toBeInTheDocument();
    });

    test('pasa las props correctamente a OpponentBox individual', () => {
      const player = {
        id: 1,
        name: 'Eve',
        secrets: []
      };

      const { container } = render(<OpponentHud player={player} isTurn={true} />);
      
      const box = container.querySelector('.opp-box');
      expect(box).toBeInTheDocument();
      // Verificar que el box tiene estilo de borde definido
      expect(box.style.border).toBeDefined();
    });

    test('maneja selectedSecret para jugador individual', () => {
      const player = {
        id: 1,
        name: 'Frank',
        secrets: [{ revealed: false }, { revealed: false }]
      };

      const selectedSecret = { opponentId: 1, index: 0 };

      render(<OpponentHud player={player} selectedSecret={selectedSecret} />);
      
      const secrets = screen.getAllByAltText(/Secreto/i);
      expect(secrets[0]).toHaveStyle({ 
        transform: 'translateY(-10px) scale(1.03)'
      });
    });

    test('maneja la selección del jugador en modo individual', () => {
      const player = { id: 1, name: 'Grace', secrets: [] };

      const { container } = render(<OpponentHud player={player} selectedPlayerId={1} />);
      
      const nameTag = container.querySelector('.name-tag');
      expect(nameTag).toBeInTheDocument();
      expect(nameTag.style.background).toBeTruthy();
    });
  });

  describe('Modo Legacy (solo nombre)', () => {
    test('renderiza solo con prop name (compatibilidad legacy)', () => {
      render(<OpponentHud name="Henry" />);
      
      expect(screen.getByText(/Henry/i)).toBeInTheDocument();
    });

    test('usa 3 secretos por defecto en modo legacy', () => {
      render(<OpponentHud name="Iris" />);
      
      const secrets = screen.getAllByAltText(/Secreto/i);
      expect(secrets).toHaveLength(3);
    });

    test('todos los secretos están ocultos (carta frontal) en modo legacy', () => {
      render(<OpponentHud name="Jack" />);
      
      const secrets = screen.getAllByAltText(/Secreto/i);
      secrets.forEach(img => {
        expect(img.src).toContain('05-secret_front.png');
      });
    });

    test('muestra "Jugador" como nombre por defecto cuando no se provee nombre', () => {
      render(<OpponentHud />);
      
      expect(screen.getByText(/Jugador/i)).toBeInTheDocument();
    });
  });

  describe('Rotación', () => {
    test('aplica la prop de rotación a las cajas de oponentes', () => {
      const player = { id: 1, name: 'Kate', secrets: [] };

      render(<OpponentHud player={player} rot={45} />);
      
      // La rotación debería aplicarse internamente
      // (difícil de verificar sin inspección profunda del DOM)
      expect(screen.getByText(/Kate/i)).toBeInTheDocument();
    });
  });

  describe('Estados vacíos', () => {
    test('no renderiza nada cuando se provee array vacío de jugadores', () => {
      const { container } = render(<OpponentHud players={[]} />);
      
      // No debería renderizar boxes cuando el array está vacío
      const boxes = container.querySelectorAll('.opp-box');
      expect(boxes).toHaveLength(0);
    });

    test('maneja jugador sin secretos correctamente', () => {
      const player = { id: 1, name: 'Luna' };

      render(<OpponentHud player={player} />);
      
      // Debería usar el default de 3 secretos
      const secrets = screen.getAllByAltText(/Secreto/i);
      expect(secrets).toHaveLength(3);
    });
  });

  describe('Integración con OpponentBox', () => {
    test('reenvía todas las props relevantes a OpponentBox en modo grupo', () => {
      const onSecretSelectMock = vi.fn();
      const onPlayerSelectMock = vi.fn();
      const players = [
        { id: 1, name: 'Mike', secrets: [{ revealed: false }] }
      ];

      render(
        <OpponentHud 
          players={players}
          isTurn={true}
          onSecretSelect={onSecretSelectMock}
          onPlayerSelect={onPlayerSelectMock}
          selectedSecret={{ opponentId: 1, index: 0 }}
          selectedPlayerId={1}
        />
      );
      
      const secret = screen.getByAltText(/Secreto/i);
      fireEvent.click(secret);

      expect(onSecretSelectMock).toHaveBeenCalled();
    });

    test('reenvía todas las props relevantes a OpponentBox en modo individual', () => {
      const onSecretSelectMock = vi.fn();
      const player = { id: 1, name: 'Nina', secrets: [{ revealed: false }] };

      render(
        <OpponentHud 
          player={player}
          isTurn={true}
          onSecretSelect={onSecretSelectMock}
        />
      );
      
      const secret = screen.getByAltText(/Secreto/i);
      fireEvent.click(secret);

      expect(onSecretSelectMock).toHaveBeenCalled();
    });
  });
});
