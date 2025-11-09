import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import SecretRevealNotification from '../components/mesa/SecretRevealNotification';

describe('SecretRevealNotification', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  test('renderiza el nombre del jugador y mensaje de notificación', () => {
    render(
      <SecretRevealNotification 
        playerName="Alice" 
        secret="Some secret" 
        onComplete={vi.fn()} 
      />
    );

    expect(screen.getByText(/Alice ha revelado un secreto!/i)).toBeInTheDocument();
  });

  test('muestra imagen de asesino para secreto de asesino', () => {
    render(
      <SecretRevealNotification 
        playerName="Bob" 
        secret="You're the Murderer!!" 
        onComplete={vi.fn()} 
      />
    );

    // Verificar que se renderiza la imagen del asesino
    const image = screen.getByAltText(/Revealed Secret/i);
    expect(image).toBeInTheDocument();
    expect(image.src).toContain('03-secret_murderer.png');
  });

  test('muestra imagen de cómplice para secreto de cómplice', () => {
    render(
      <SecretRevealNotification 
        playerName="Charlie" 
        secret="You're the Accomplice!" 
        onComplete={vi.fn()} 
      />
    );

    const image = screen.getByAltText(/Revealed Secret/i);
    expect(image).toBeInTheDocument();
    expect(image.src).toContain('04-secret_accomplice.png');
  });

  test('muestra imagen genérica para secretos normales', () => {
    render(
      <SecretRevealNotification 
        playerName="Dana" 
        secret="Normal Secret" 
        onComplete={vi.fn()} 
      />
    );

    const image = screen.getByAltText(/Revealed Secret/i);
    expect(image).toBeInTheDocument();
    expect(image.src).toContain('06-secret_back.png');
  });

  test('llama a onComplete después de 3.5 segundos para secretos normales', () => {
    const onCompleteMock = vi.fn();
    
    render(
      <SecretRevealNotification 
        playerName="Eve" 
        secret="Normal secret" 
        onComplete={onCompleteMock} 
      />
    );

    expect(onCompleteMock).not.toHaveBeenCalled();

    // Avanzar el tiempo 3.5 segundos
    vi.advanceTimersByTime(3500);

    // Verificar que se llamó
    expect(onCompleteMock).toHaveBeenCalledTimes(1);
  });

  test('llama a onComplete después de 5 segundos para asesino', () => {
    const onCompleteMock = vi.fn();
    
    render(
      <SecretRevealNotification 
        playerName="Murderer" 
        secret="You're the Murderer!!" 
        isMurderer={true}
        onComplete={onCompleteMock} 
      />
    );

    expect(onCompleteMock).not.toHaveBeenCalled();

    // No debería llamarse a los 3.5s
    vi.advanceTimersByTime(3500);
    expect(onCompleteMock).not.toHaveBeenCalled();

    // Debería llamarse a los 5s
    vi.advanceTimersByTime(1500);
    expect(onCompleteMock).toHaveBeenCalledTimes(1);
  });

  test('llama a onComplete después de 4 segundos para cómplice', () => {
    const onCompleteMock = vi.fn();
    
    render(
      <SecretRevealNotification 
        playerName="Accomplice" 
        secret="You're the Accomplice!" 
        isAccomplice={true}
        onComplete={onCompleteMock} 
      />
    );

    expect(onCompleteMock).not.toHaveBeenCalled();

    // No debería llamarse a los 3.5s
    vi.advanceTimersByTime(3500);
    expect(onCompleteMock).not.toHaveBeenCalled();

    // Debería llamarse a los 4s
    vi.advanceTimersByTime(500);
    expect(onCompleteMock).toHaveBeenCalledTimes(1);
  });

  test('animación de flip se dispara después de 300ms', () => {
    render(
      <SecretRevealNotification 
        playerName="Frank" 
        secret="Secret" 
        onComplete={vi.fn()} 
      />
    );

    // Inicialmente el componente se renderiza
    expect(screen.getByText(/Frank ha revelado un secreto!/i)).toBeInTheDocument();
    
    // La imagen ya está visible desde el inicio
    const revealedImage = screen.getByAltText(/Revealed Secret/i);
    expect(revealedImage).toBeInTheDocument();

    // Avanzar tiempo de animación para verificar que el flip state cambia
    vi.advanceTimersByTime(300);
    
    // Verificar que la imagen sigue visible después del flip
    expect(screen.getByAltText(/Revealed Secret/i)).toBeInTheDocument();
  });

  test('limpia los timers al desmontar', () => {
    const onCompleteMock = vi.fn();
    
    const { unmount } = render(
      <SecretRevealNotification 
        playerName="Grace" 
        secret="Test" 
        onComplete={onCompleteMock} 
      />
    );

    // Desmontar antes de que se disparen los timers
    unmount();

    // Avanzar tiempo
    vi.advanceTimersByTime(5000);

    // No debería llamarse porque se limpió
    expect(onCompleteMock).not.toHaveBeenCalled();
  });

  test('maneja secretos undefined correctamente', () => {
    render(
      <SecretRevealNotification 
        playerName="Henry" 
        secret={undefined} 
        onComplete={vi.fn()} 
      />
    );

    // Debería renderizar imagen genérica
    const image = screen.getByAltText(/Revealed Secret/i);
    expect(image).toBeInTheDocument();
    expect(image.src).toContain('06-secret_back.png');
  });

  test('overlay tiene el z-index correcto para visibilidad', () => {
    const { container } = render(
      <SecretRevealNotification 
        playerName="Iris" 
        secret="Test" 
        onComplete={vi.fn()} 
      />
    );

    const overlay = container.firstChild;
    expect(overlay).toHaveStyle({ zIndex: '10000' });
  });


  test('detecta automáticamente cómplice por texto del secreto', () => {
    const { container } = render(
      <SecretRevealNotification 
        playerName="Auto Accomplice" 
        secret="You're the Accomplice!" 
        onComplete={vi.fn()} 
      />
    );

    // Debería mostrar la imagen de cómplice
    const image = screen.getByAltText(/Revealed Secret/i);
    expect(image.src).toContain('04-secret_accomplice.png');
  });

});
