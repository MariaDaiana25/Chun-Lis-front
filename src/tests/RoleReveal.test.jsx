import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { vi } from 'vitest';
import RoleReveal from '../components/mesa/RoleReveal';

describe('RoleReveal', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('Renderizado inicial', () => {
    test('no renderiza nada si no hay rol', () => {
      const { container } = render(
        <RoleReveal 
          myRole={null} 
          totalPlayers={4}
          onClose={vi.fn()} 
        />
      );
      
      expect(container.firstChild).toBeNull();
    });

    test('no renderiza si el rol no es murderer o accomplice', () => {
      const { container } = render(
        <RoleReveal 
          myRole="detective" 
          totalPlayers={4}
          onClose={vi.fn()} 
        />
      );
      
      expect(container.firstChild).toBeNull();
    });

    test('muestra fase intro inicialmente cuando hay rol válido', () => {
      render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={4}
          onClose={vi.fn()} 
        />
      );
      
      expect(screen.getByText('Tu rol será revelado...')).toBeInTheDocument();
    });
  });

  describe('Asesino sin cómplice (≤4 jugadores)', () => {
    test('muestra correctamente el rol de asesino', () => {
      render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={4}
          onClose={vi.fn()} 
        />
      );
      
      // Avanzar 2 segundos para pasar a fase reveal
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      expect(screen.getByText('¡ERES EL ASESINO!')).toBeInTheDocument();
      expect(screen.getByText('Debes ocultar tu identidad y eliminar a los detectives')).toBeInTheDocument();
    });

    test('no muestra información del cómplice con 4 o menos jugadores', () => {
      const accompliceInfo = { playerId: 2, playerName: 'Juan' };
      
      render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={4}
          accompliceInfo={accompliceInfo}
          onClose={vi.fn()} 
        />
      );
      
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      expect(screen.getByText('¡ERES EL ASESINO!')).toBeInTheDocument();
      
      // No debería mostrar info del cómplice
      expect(screen.queryByText(/Tu cómplice es:/i)).not.toBeInTheDocument();
      expect(screen.queryByText('Juan')).not.toBeInTheDocument();
    });

    test('llama a onClose después de 6 segundos', () => {
      const onCloseMock = vi.fn();
      
      render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={4}
          onClose={onCloseMock} 
        />
      );
      
      expect(onCloseMock).not.toHaveBeenCalled();
      
      // Avanzar 6 segundos
      vi.advanceTimersByTime(6000);
      
      expect(onCloseMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('Asesino con cómplice (≥5 jugadores)', () => {
    test('muestra el rol de asesino y la información del cómplice', () => {
      const accompliceInfo = { playerId: 2, playerName: 'María' };
      
      render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={5}
          accompliceInfo={accompliceInfo}
          onClose={vi.fn()} 
        />
      );
      
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      expect(screen.getByText('¡ERES EL ASESINO!')).toBeInTheDocument();
      
      // Verificar que muestra info del cómplice
      expect(screen.getByText('Tu cómplice es:')).toBeInTheDocument();
      expect(screen.getByText('María')).toBeInTheDocument();
      expect(screen.getByText('Cómplice')).toBeInTheDocument();
    });

    test('muestra emoji de cómplice (🤝) cuando es asesino', () => {
      const accompliceInfo = { playerId: 2, playerName: 'Pedro' };
      
      const { container } = render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={5}
          accompliceInfo={accompliceInfo}
          onClose={vi.fn()} 
        />
      );
      
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      const partnerIcon = container.querySelector('.partner-icon');
      expect(partnerIcon).toHaveTextContent('🤝');
    });

    test('no muestra info del cómplice si no está disponible aún', () => {
      render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={5}
          accompliceInfo={null}
          onClose={vi.fn()} 
        />
      );
      
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      expect(screen.getByText('¡ERES EL ASESINO!')).toBeInTheDocument();
      expect(screen.queryByText(/Tu cómplice es:/i)).not.toBeInTheDocument();
    });
  });

  describe('Cómplice con asesino (≥5 jugadores)', () => {
    test('muestra el rol de cómplice y la información del asesino', () => {
      const murdererInfo = { playerId: 1, playerName: 'Carlos' };
      
      render(
        <RoleReveal 
          myRole="accomplice" 
          totalPlayers={6}
          murdererInfo={murdererInfo}
          onClose={vi.fn()} 
        />
      );
      
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      expect(screen.getByText('¡ERES EL CÓMPLICE!')).toBeInTheDocument();
      
      // Verificar que muestra info del asesino con texto correcto
      expect(screen.getByText('El asesino es:')).toBeInTheDocument();
      expect(screen.getByText('Carlos')).toBeInTheDocument();
      expect(screen.getByText('Asesino')).toBeInTheDocument();
    });

    test('muestra emoji de asesino (🗡️) cuando es cómplice', () => {
      const murdererInfo = { playerId: 1, playerName: 'Ana' };
      
      const { container } = render(
        <RoleReveal 
          myRole="accomplice" 
          totalPlayers={5}
          murdererInfo={murdererInfo}
          onClose={vi.fn()} 
        />
      );
      
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      const partnerIcon = container.querySelector('.partner-icon');
      expect(partnerIcon).toHaveTextContent('🗡️');
    });

    test('muestra descripción correcta para cómplice', () => {
      render(
        <RoleReveal 
          myRole="accomplice" 
          totalPlayers={5}
          murdererInfo={{ playerId: 1, playerName: 'Luis' }}
          onClose={vi.fn()} 
        />
      );
      
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      expect(screen.getByText('Ayuda al asesino a mantener su secreto en las sombras')).toBeInTheDocument();
    });
  });

  describe('Transiciones de fase', () => {
    test('cambia de intro a reveal después de 2 segundos', () => {
      render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={4}
          onClose={vi.fn()} 
        />
      );
      
      // Inicialmente debe estar en intro
      expect(screen.getByText('Tu rol será revelado...')).toBeInTheDocument();
      
      // Avanzar 2 segundos
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      // Ahora debe mostrar el rol
      expect(screen.queryByText('Tu rol será revelado...')).not.toBeInTheDocument();
      expect(screen.getByText('¡ERES EL ASESINO!')).toBeInTheDocument();
    });

    test('aplica clases CSS correctas según la fase', () => {
      const { container } = render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={4}
          onClose={vi.fn()} 
        />
      );
      
      // Fase intro
      let overlay = container.querySelector('.role-reveal-overlay');
      expect(overlay).toHaveClass('intro');
      
      // Avanzar a fase reveal
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      overlay = container.querySelector('.role-reveal-overlay');
      expect(overlay).toHaveClass('reveal');
    });

    test('aplica clase CSS según el rol (murderer/accomplice)', () => {
      const { container } = render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={4}
          onClose={vi.fn()} 
        />
      );
      
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      const rolePhase = container.querySelector('.role-phase');
      expect(rolePhase).toHaveClass('murderer');
    });
  });

  describe('Efectos visuales', () => {
    test('renderiza efectos de fondo (particles y glow)', () => {
      const { container } = render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={4}
          onClose={vi.fn()} 
        />
      );
      
      expect(container.querySelector('.reveal-bg-effects')).toBeInTheDocument();
      expect(container.querySelector('.reveal-particles')).toBeInTheDocument();
      expect(container.querySelector('.reveal-glow')).toBeInTheDocument();
    });

    test('muestra iconos correctos según el rol', () => {
      const { container } = render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={4}
          onClose={vi.fn()} 
        />
      );
      
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      
      const iconLarge = container.querySelector('.role-icon-large');
      expect(iconLarge).toHaveTextContent('🗡️');
    });
  });

  describe('Límite de ejecución', () => {
    test('no ejecuta la animación múltiples veces si hasStarted es true', () => {
      const onCloseMock = vi.fn();
      
      const { rerender } = render(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={4}
          onClose={onCloseMock} 
        />
      );
      
      vi.advanceTimersByTime(6000);
      expect(onCloseMock).toHaveBeenCalledTimes(1);
      
      // Rerenderizar con mismas props
      rerender(
        <RoleReveal 
          myRole="murderer" 
          totalPlayers={4}
          onClose={onCloseMock} 
        />
      );
      
      vi.advanceTimersByTime(6000);
      // No debería llamar onClose nuevamente
      expect(onCloseMock).toHaveBeenCalledTimes(1);
    });
  });
});
