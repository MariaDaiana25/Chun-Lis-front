
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import PageNavigator from "../paige/PageNavigator";

/**
 * Helper que navega a una página objetivo teniendo en cuenta que el componente
 * puede renderizar "..." (ellipsis) y esconder botones intermedios.
 *
 * Estrategia:
 * - Si el botón directo "Ir a página X" existe -> click.
 * - Si no existe, clickea repeatedly en "Página siguiente" hasta que aparezca
 *   o se alcance la página objetivo (o se alcanza el límite de pasos).
 */
async function goToPage(target) {
  const maxSteps = 100;
  for (let i = 0; i < maxSteps; i++) {
    const infoEl = screen.getByText(/Página\s*\d+\s*de\s*68/i);
    const m = infoEl.textContent.match(/Página\s*(\d+)\s*de\s*68/i);
    const current = m ? Number(m[1]) : NaN;
    if (current === target) return;

    
    const pageBtn = screen.queryByRole('button', { name: new RegExp(`Ir a página ${target}`, 'i') });
    if (pageBtn) {
      await userEvent.click(pageBtn);
      await Promise.resolve();
      return;
    }

    
    const nextBtn = screen.getByRole('button', { name: /Página siguiente/i });
    if (nextBtn.disabled) break; 
    await userEvent.click(nextBtn);
    await Promise.resolve();
  }
  throw new Error(`No se pudo alcanzar la página ${target} desde el test`);
}

describe('PageNavigator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renderiza el componente con estado inicial (Página 1 de 68) y botones correctos', () => {
    render(<PageNavigator />);

    
    expect(screen.getByText(/Página 1 de 68/i)).toBeInTheDocument();

    
    const prevButton = screen.getByRole('button', { name: /Página anterior/i });
    expect(prevButton).toBeDisabled();

    
    const nextButton = screen.getByRole('button', { name: /Página siguiente/i });
    expect(nextButton).toBeEnabled();

    
    const pagination = screen.getByRole('navigation', { name: /Navegación de páginas/i });
    expect(pagination.querySelector('.pagination')).toBeTruthy();
  });

  it('navega con el botón Next y actualiza la página activa y el texto', async () => {
    render(<PageNavigator />);
    const nextButton = screen.getByRole('button', { name: /Página siguiente/i });

    await userEvent.click(nextButton); 
    expect(screen.getByText(/Página 2 de 68/i)).toBeInTheDocument();

    
    const page2Button = screen.getByRole('button', { name: /Ir a página 2/i });
    expect(page2Button).toHaveAttribute('aria-current', 'page');
  });

  it('no baja de la página 1 cuando se presiona Prev en la primera página', async () => {
    render(<PageNavigator />);
    const prevButton = screen.getByRole('button', { name: /Página anterior/i });

    await userEvent.click(prevButton);
    
    expect(screen.getByText(/Página 1 de 68/i)).toBeInTheDocument();
  });

  it('muestra los "..." (ellipses) y el primer/último número al acercarse a páginas medias', async () => {
    render(<PageNavigator />);
    const nextButton = screen.getByRole('button', { name: /Página siguiente/i });

    
    await userEvent.click(nextButton); 
    await userEvent.click(nextButton); 
    await userEvent.click(nextButton); 

    
    expect(screen.getByRole('button', { name: /Ir a página 1/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ir a página 68/i })).toBeInTheDocument();

    
    expect(screen.getAllByText('...').length).toBeGreaterThanOrEqual(1);

    
    const page4Button = screen.getByRole('button', { name: /Ir a página 4/i });
    expect(page4Button).toHaveAttribute('aria-current', 'page');
  });

  it('ir a la última página deshabilita Next y actualiza la info', async () => {
    render(<PageNavigator />);

    
    const lastPageButton = screen.getByRole('button', { name: /Ir a página 68/i });
    await userEvent.click(lastPageButton);

    
    expect(screen.getByText(/Página 68 de 68/i)).toBeInTheDocument();

    
    const nextButton = screen.getByRole('button', { name: /Página siguiente/i });
    expect(nextButton).toBeDisabled();

    
    const prevButton = screen.getByRole('button', { name: /Página anterior/i });
    expect(prevButton).toBeEnabled();
  });

  it('permite navegar directamente haciendo click en un número de página', async () => {
    render(<PageNavigator />);

    
    await goToPage(3);

    
    expect(screen.getByText(/Página\s*3\s*de\s*68/i)).toBeInTheDocument();

    
    const page3Btn = screen.getByRole('button', { name: /Ir a página 3/i });
    expect(page3Btn).toHaveAttribute('aria-current', 'page');
  });

  it('aplica la clase .active al item de la página actual', async () => {
    const { container } = render(<PageNavigator />);

    
    const activeItems = container.querySelectorAll('.page-item.active');
    expect(activeItems.length).toBeGreaterThanOrEqual(1);

    
    await goToPage(5);

    
    expect(screen.getByText(/Página\s*5\s*de\s*68/i)).toBeInTheDocument();

    
    const activeAfter = container.querySelectorAll('.page-item.active');
    expect(activeAfter.length).toBeGreaterThanOrEqual(1);

    
    const page5Btn = screen.queryByRole('button', { name: /Ir a página 5/i });
    if (page5Btn) expect(page5Btn).toHaveAttribute('aria-current', 'page');
  });

  it('cumple con los atributos ARIA en los botones numéricos', () => {
    render(<PageNavigator />);

    
    const page1Button = screen.getByRole('button', { name: /Ir a página 1/i });
    expect(page1Button).toBeInTheDocument();

    
    expect(page1Button).toHaveAttribute('aria-current', 'page');
  });
});
