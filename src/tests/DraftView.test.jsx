import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import DraftView from '../components/DraftView';
import Card from '../components/Card';

// Mock del componente Card
vi.mock('../components/Card', () => ({
  default: vi.fn(({ label, w, h, interactive }) => (
    <div data-testid="card-mock" data-label={label} data-width={w} data-height={h} data-interactive={interactive}>
      {label}
    </div>
  ))
}));

// Mock del CSS
vi.mock('../styles/DraftView.css', () => ({}));

// Datos de prueba
const mockDraftCards = [
  { id: 'card-1', t: 'Carta 1', label: 'Carta 1', name: 'Carta 1' },
  { id: 'card-2', t: 'Carta 2', label: 'Carta 2', name: 'Carta 2' },
  { id: 'card-3', t: 'Carta 3', label: 'Carta 3', name: 'Carta 3' }
];

describe('DraftView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Loading State', () => {
    it('shows loading state when loading is true', () => {
      render(<DraftView loading={true} />);
      
      expect(screen.getByText('Próximas Cartas')).toBeInTheDocument();
      expect(screen.getByText('(Fijas desde el inicio)')).toBeInTheDocument();
      
      const loadingElements = screen.getAllByText('Cargando...');
      expect(loadingElements).toHaveLength(3);
    });

    it('shows loading skeletons with correct structure', () => {
      render(<DraftView loading={true} />);
      
      expect(screen.getByText('Próximas Cartas')).toBeInTheDocument();
      expect(screen.getByText('(Fijas desde el inicio)')).toBeInTheDocument();
      
      // Verificar que hay 3 slots de loading
      const loadingElements = screen.getAllByText('Cargando...');
      expect(loadingElements).toHaveLength(3);
    });
  });

  describe('Error State', () => {
    it('shows error message when error is provided', () => {
      const errorMessage = 'Error al cargar las cartas';
      render(<DraftView error={errorMessage} />);
      
      expect(screen.getByText('Próximas Cartas')).toBeInTheDocument();
      expect(screen.getByText('(Fijas desde el inicio)')).toBeInTheDocument();
      expect(screen.getByText(errorMessage)).toBeInTheDocument();
    });

    it('shows different error messages correctly', () => {
      const errorMessage = 'Network error';
      render(<DraftView error={errorMessage} />);
      
      expect(screen.getByText(errorMessage)).toBeInTheDocument();
    });
  });

  describe('Draft Cards Display', () => {
    it('renders draft cards correctly', () => {
      render(<DraftView draftCards={mockDraftCards} />);
      
      // Verificar que se renderizan las cartas
      const cardElements = screen.getAllByTestId('card-mock');
      expect(cardElements).toHaveLength(3);
      
      // Verificar que Card fue llamado 3 veces
      expect(Card).toHaveBeenCalledTimes(3);
      
      // Verificar los props pasados al componente Card para cada llamada
      expect(Card).toHaveBeenNthCalledWith(1, {
        label: 'Carta 1',
        w: 84,
        h: 120,
        interactive: false
      }, undefined);
      
      expect(Card).toHaveBeenNthCalledWith(2, {
        label: 'Carta 2',
        w: 84,
        h: 120,
        interactive: false
      }, undefined);
      
      expect(Card).toHaveBeenNthCalledWith(3, {
        label: 'Carta 3',
        w: 84,
        h: 120,
        interactive: false
      }, undefined);
    });

    it('uses correct fallback for card labels', () => {
      const cardsWithDifferentLabels = [
        { id: 'card-1', t: 'Tipo A' },
        { id: 'card-2', label: 'Etiqueta B' },
        { id: 'card-3', name: 'Nombre C' },
        { id: 'card-4' } // Sin label específico
      ];
      
      render(<DraftView draftCards={cardsWithDifferentLabels} />);
      
      // Verificar que Card fue llamado con los labels correctos
      expect(Card).toHaveBeenNthCalledWith(1, {
        label: 'Tipo A',
        w: 84,
        h: 120,
        interactive: false
      }, undefined);
      
      expect(Card).toHaveBeenNthCalledWith(2, {
        label: 'Etiqueta B',
        w: 84,
        h: 120,
        interactive: false
      }, undefined);
      
      expect(Card).toHaveBeenNthCalledWith(3, {
        label: 'Nombre C',
        w: 84,
        h: 120,
        interactive: false
      }, undefined);
      
      expect(Card).toHaveBeenNthCalledWith(4, {
        label: 'Carta 4',
        w: 84,
        h: 120,
        interactive: false
      }, undefined);
    });

    it('handles empty draft cards array', () => {
      render(<DraftView draftCards={[]} />);
      
      // Debería mostrar 3 slots vacíos
      const emptySlots = screen.getAllByText('---');
      expect(emptySlots).toHaveLength(3);
      expect(Card).not.toHaveBeenCalled();
    });

    it('handles partial draft cards array', () => {
      const partialCards = [mockDraftCards[0]]; // Solo una carta
      render(<DraftView draftCards={partialCards} />);
      
      // Una carta real y dos slots vacíos
      const cardElements = screen.getAllByTestId('card-mock');
      expect(cardElements).toHaveLength(1);
      
      const emptySlots = screen.getAllByText('---');
      expect(emptySlots).toHaveLength(2);
    });

    it('handles more than 3 draft cards - shows all cards', () => {
      const extraCards = [
        ...mockDraftCards,
        { id: 'card-4', t: 'Carta 4' }
      ];
      
      render(<DraftView draftCards={extraCards} />);
      
      // Muestra todas las cartas (no limita a 3)
      const cardElements = screen.getAllByTestId('card-mock');
      expect(cardElements).toHaveLength(4);
      
      // Verificar que la cuarta carta también se muestra
      expect(screen.getByText('Carta 4')).toBeInTheDocument();
    });
  });

  describe('Card Component Integration', () => {
    it('passes correct props to Card component', () => {
      render(<DraftView draftCards={[mockDraftCards[0]]} />);
      
      expect(Card).toHaveBeenCalledWith({
        label: 'Carta 1',
        w: 84,
        h: 120,
        interactive: false
      }, undefined);
    });

    it('renders cards as non-interactive', () => {
      render(<DraftView draftCards={[mockDraftCards[0]]} />);
      
      const cardElement = screen.getByTestId('card-mock');
      expect(cardElement).toHaveAttribute('data-interactive', 'false');
    });
  });

  describe('Default Props', () => {
    it('renders with default props when no props provided', () => {
      render(<DraftView />);
      
      // Debería mostrar 3 slots vacíos
      const emptySlots = screen.getAllByText('---');
      expect(emptySlots).toHaveLength(3);
      expect(Card).not.toHaveBeenCalled();
    });

    it('handles undefined draftCards gracefully', () => {
      render(<DraftView draftCards={undefined} />);
      
      const emptySlots = screen.getAllByText('---');
      expect(emptySlots).toHaveLength(3);
      expect(Card).not.toHaveBeenCalled();
    });
  });

  describe('Structure and Layout', () => {
    it('renders correct header structure in normal state', () => {
      render(<DraftView draftCards={mockDraftCards} />);
      
      // En el estado normal, el header solo muestra el subtítulo vacío según el código
      const subtitle = document.querySelector('.draft-subtitle');
      expect(subtitle).toBeInTheDocument();
      expect(subtitle).toHaveTextContent('');
    });

    it('renders correct header structure in loading state', () => {
      render(<DraftView loading={true} />);
      
      // En loading state, muestra el título completo
      expect(screen.getByText('Próximas Cartas')).toBeInTheDocument();
      expect(screen.getByText('(Fijas desde el inicio)')).toBeInTheDocument();
    });

    it('renders correct header structure in error state', () => {
      render(<DraftView error="Test error" />);
      
      // En error state, también muestra el título completo
      expect(screen.getByText('Próximas Cartas')).toBeInTheDocument();
      expect(screen.getByText('(Fijas desde el inicio)')).toBeInTheDocument();
    });

    it('maintains consistent slot structure', () => {
      const { container } = render(<DraftView draftCards={mockDraftCards} />);
      
      const draftSlots = container.querySelectorAll('.draft-slot');
      expect(draftSlots).toHaveLength(3);
    });
  });

  describe('Key and Index Handling', () => {
    it('renders correct number of slots with cards', () => {
      render(<DraftView draftCards={mockDraftCards} />);
      
      // Verificar que se renderizan las 3 cartas
      const cardElements = screen.getAllByTestId('card-mock');
      expect(cardElements).toHaveLength(3);
      
      // Verificar que los textos de las cartas están presentes
      expect(screen.getByText('Carta 1')).toBeInTheDocument();
      expect(screen.getByText('Carta 2')).toBeInTheDocument();
      expect(screen.getByText('Carta 3')).toBeInTheDocument();
    });

    it('renders correct number of slots with cards without ids', () => {
      const cardsWithoutIds = [
        { t: 'Carta A' },
        { t: 'Carta B' },
        { t: 'Carta C' }
      ];
      
      render(<DraftView draftCards={cardsWithoutIds} />);
      
      // Verificar que se renderizan las 3 cartas
      const cardElements = screen.getAllByTestId('card-mock');
      expect(cardElements).toHaveLength(3);
      
      // Verificar que los textos de las cartas están presentes
      expect(screen.getByText('Carta A')).toBeInTheDocument();
      expect(screen.getByText('Carta B')).toBeInTheDocument();
      expect(screen.getByText('Carta C')).toBeInTheDocument();
    });
  });

  describe('Real-time Updates', () => {
    it('updates correctly when draftCards prop changes', () => {
      const { rerender } = render(<DraftView draftCards={mockDraftCards} />);
      
      expect(screen.getByText('Carta 1')).toBeInTheDocument();
      
      // Simular actualización de WebSocket con nuevas cartas
      const newCards = [
        { id: 'card-4', t: 'Nueva Carta 1', label: 'Nueva Carta 1' },
        { id: 'card-5', t: 'Nueva Carta 2', label: 'Nueva Carta 2' },
        { id: 'card-6', t: 'Nueva Carta 3', label: 'Nueva Carta 3' }
      ];
      
      rerender(<DraftView draftCards={newCards} />);
      
      // Verificar que se muestran las nuevas cartas
      expect(screen.getByText('Nueva Carta 1')).toBeInTheDocument();
      expect(screen.getByText('Nueva Carta 2')).toBeInTheDocument();
      expect(screen.getByText('Nueva Carta 3')).toBeInTheDocument();
      
      // Verificar que las cartas antiguas no están
      expect(screen.queryByText('Carta 1')).not.toBeInTheDocument();
    });

    it('handles normalized cards from WebSocket', () => {
      // Simular cartas normalizadas que vienen del WebSocket
      const normalizedCards = [
        { id: 'Social Faux Pass::0', serverId: 'Social Faux Pass', t: 'Social Faux Pass', fromServer: true },
        { id: 'Ariadne Oliver::1', serverId: 'Ariadne Oliver', t: 'Ariadne Oliver', fromServer: true },
        { id: 'Harley Quin Wildcard::2', serverId: 'Harley Quin Wildcard', t: 'Harley Quin Wildcard', fromServer: true }
      ];
      
      render(<DraftView draftCards={normalizedCards} />);
      
      expect(screen.getByText('Social Faux Pass')).toBeInTheDocument();
      expect(screen.getByText('Ariadne Oliver')).toBeInTheDocument();
      expect(screen.getByText('Harley Quin Wildcard')).toBeInTheDocument();
    });

    it('handles empty draft after all cards taken', () => {
      const { rerender } = render(<DraftView draftCards={mockDraftCards} />);
      
      expect(screen.getByText('Carta 1')).toBeInTheDocument();
      
      // Simular draft vacío
      rerender(<DraftView draftCards={[]} />);
      
      // No debería mostrar cartas
      const cardElements = screen.queryAllByTestId('card-mock');
      expect(cardElements).toHaveLength(0);
    });

    it('re-renders with new cards maintaining card labels', () => {
      const initialCards = [
        { id: '1', t: 'Card A' },
        { id: '2', t: 'Card B' },
        { id: '3', t: 'Card C' }
      ];
      
      const { rerender } = render(<DraftView draftCards={initialCards} />);
      
      // Verificar las cartas iniciales
      expect(screen.getByText('Card A')).toBeInTheDocument();
      
      // Actualizar con una carta diferente en la primera posición
      const updatedCards = [
        { id: '4', t: 'Card D' }, // Nueva carta reemplaza Card A
        { id: '2', t: 'Card B' }, // Misma carta
        { id: '3', t: 'Card C' }  // Misma carta
      ];
      
      rerender(<DraftView draftCards={updatedCards} />);
      
      // La nueva carta debería aparecer
      expect(screen.getByText('Card D')).toBeInTheDocument();
      // Card A no debería estar
      expect(screen.queryByText('Card A')).not.toBeInTheDocument();
    });
  });
});
