import React from 'react';
import { render } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import EndOverlay from '../components/mesa/EndOverlay';

// Wrapper para react-router
const renderWithRouter = (component) => {
  return render(<BrowserRouter>{component}</BrowserRouter>);
};

describe('EndOverlay', () => {
  test('no renderiza cuando show es false', () => {
    const { container } = renderWithRouter(
      <EndOverlay show={false} winner={null} reason="test" />
    );
    
    expect(container.firstChild).toBeNull();
  });

  test('no muestra emojis en el diseño', () => {
    const { container } = renderWithRouter(
      <EndOverlay show={true} winner={['Alice']} reason="murderer_revealed" />
    );
    
    const text = container.textContent;
    // Verificar que no hay emojis comunes
    expect(text).not.toMatch(/[🎉🏆👑💀🎭]/);
  });
});
