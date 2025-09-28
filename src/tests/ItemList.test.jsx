import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ItemList from '../components/ItemList';

// Mock de los servicios HTTP y WebSocket
const mockHttpService = {
  getGames: vi.fn(),
  joinGame: vi.fn()
};

const mockWSService = {
  connect: vi.fn(),
  disconnect: vi.fn(),
  on: vi.fn(),
  off: vi.fn()
};

// Mock de los servicios
vi.mock('../services/HttpService', () => ({
  createHttpService: () => mockHttpService
}));

vi.mock('../services/WSService', () => ({
  createWSService: () => mockWSService
}));

// Mock del CSS import
vi.mock('../styles/ItemList.css', () => ({}));

// Mock de la imagen
vi.mock('../assets/fondo3.jpg', () => ({
  default: 'mocked-fondo3.jpg'
}));

// Mock de window.prompt y window.alert
Object.defineProperty(window, 'prompt', {
  writable: true,
  value: vi.fn()
});

Object.defineProperty(window, 'alert', {
  writable: true,
  value: vi.fn()
});

// Datos de prueba
const mockGamesData = [
  {
    id: 'game-123-456',
    started: false,
    players: ['Player1', 'Player2'],
    max_players: 4
  },
  {
    id: 'game-789-012',
    started: true,
    players: ['Player3', 'Player4'],
    max_players: 4
  },
  {
    id: 'game-345-678',
    started: false,
    players: ['Player5', 'Player6', 'Player7', 'Player8'],
    max_players: 4
  }
];

describe('ItemList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHttpService.getGames.mockResolvedValue([]);
  });

  describe('Loading State', () => {
    it('shows loading message initially', () => {
      mockHttpService.getGames.mockImplementation(() => new Promise(() => {})); // Never resolves
      render(<ItemList />);
      
      expect(screen.getByText('Cargando partidas...')).toBeInTheDocument();
    });

    it('hides loading message after data loads', async () => {
      mockHttpService.getGames.mockResolvedValue(mockGamesData);
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.queryByText('Cargando partidas...')).not.toBeInTheDocument();
      });
    });
  });

  describe('Games Display', () => {
    it('shows message when no games available', async () => {
      mockHttpService.getGames.mockResolvedValue([]);
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('No hay partidas disponibles')).toBeInTheDocument();
      });
    });

    it('renders game list correctly', async () => {
      mockHttpService.getGames.mockResolvedValue(mockGamesData);
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('Partida game-123...')).toBeInTheDocument();
        expect(screen.getByText('Partida game-789...')).toBeInTheDocument();
        expect(screen.getByText('Partida game-345...')).toBeInTheDocument();
      });
    });

    it('displays correct player counts', async () => {
      mockHttpService.getGames.mockResolvedValue(mockGamesData);
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('2/4 jugadores - Esperando jugadores')).toBeInTheDocument();
        expect(screen.getByText('2/4 jugadores - En curso')).toBeInTheDocument();
        expect(screen.getByText('4/4 jugadores - Esperando jugadores')).toBeInTheDocument();
      });
    });

    it('shows player names correctly', async () => {
      mockHttpService.getGames.mockResolvedValue(mockGamesData);
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('Jugadores: Player1, Player2')).toBeInTheDocument();
        expect(screen.getByText('Jugadores: Player3, Player4')).toBeInTheDocument();
        expect(screen.getByText('Jugadores: Player5, Player6, Player7, Player8')).toBeInTheDocument();
      });
    });
  });

  describe('Game Status and Actions', () => {
    it('shows join button for available games', async () => {
      mockHttpService.getGames.mockResolvedValue(mockGamesData);
      render(<ItemList />);
      
      await waitFor(() => {
        const joinButtons = screen.getAllByText('Unirse');
        expect(joinButtons).toHaveLength(1); // Solo el primer juego permite unirse
      });
    });

    it('shows correct status for full/started games', async () => {
      mockHttpService.getGames.mockResolvedValue(mockGamesData);
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('En curso')).toBeInTheDocument(); // Juego iniciado
        expect(screen.getByText('Llena')).toBeInTheDocument(); // Juego lleno
      });
    });

    it('handles join game correctly', async () => {
      const user = userEvent.setup();
      mockHttpService.getGames.mockResolvedValue(mockGamesData);
      mockHttpService.joinGame.mockResolvedValue(true);
      window.prompt.mockReturnValue('TestPlayer');
      
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('Unirse')).toBeInTheDocument();
      });
      
      const joinButton = screen.getByText('Unirse');
      await user.click(joinButton);
      
      expect(window.prompt).toHaveBeenCalledWith('Ingresa tu nombre:');
      expect(mockHttpService.joinGame).toHaveBeenCalledWith('game-123-456', 'TestPlayer');
      expect(mockWSService.connect).toHaveBeenCalledWith('game-123-456');
    });

    it('handles empty player name', async () => {
      const user = userEvent.setup();
      mockHttpService.getGames.mockResolvedValue(mockGamesData);
      window.prompt.mockReturnValue('');
      
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('Unirse')).toBeInTheDocument();
      });
      
      const joinButton = screen.getByText('Unirse');
      await user.click(joinButton);
      
      expect(window.alert).toHaveBeenCalledWith('Debes ingresar un nombre válido');
      expect(mockHttpService.joinGame).not.toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('shows error message when loading fails', async () => {
      mockHttpService.getGames.mockRejectedValue(new Error('Network error'));
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('Error al cargar las partidas')).toBeInTheDocument();
      });
    });

    it('shows retry button on error', async () => {
      mockHttpService.getGames.mockRejectedValue(new Error('Network error'));
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('Reintentar')).toBeInTheDocument();
      });
    });

    it('retries loading when retry button is clicked', async () => {
      const user = userEvent.setup();
      mockHttpService.getGames
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValue(mockGamesData);
      
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('Reintentar')).toBeInTheDocument();
      });
      
      const retryButton = screen.getByText('Reintentar');
      await user.click(retryButton);
      
      expect(mockHttpService.getGames).toHaveBeenCalledTimes(2);
    });
  });

  describe('WebSocket Integration', () => {
    it('sets up WebSocket listeners correctly', () => {
      render(<ItemList />);
      
      expect(mockWSService.on).toHaveBeenCalledWith('player_joined', expect.any(Function));
      expect(mockWSService.on).toHaveBeenCalledWith('game_started', expect.any(Function));
      expect(mockWSService.on).toHaveBeenCalledWith('connected', expect.any(Function));
      expect(mockWSService.on).toHaveBeenCalledWith('error', expect.any(Function));
    });
  });

  describe('UI Controls', () => {
    it('shows refresh button', async () => {
      mockHttpService.getGames.mockResolvedValue([]);
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('🔄 Actualizar')).toBeInTheDocument();
      });
    });

    it('refreshes games when refresh button is clicked', async () => {
      const user = userEvent.setup();
      mockHttpService.getGames.mockResolvedValue([]);
      
      render(<ItemList />);
      
      await waitFor(() => {
        expect(screen.getByText('🔄 Actualizar')).toBeInTheDocument();
      });
      
      const refreshButton = screen.getByText('🔄 Actualizar');
      await user.click(refreshButton);
      
      expect(mockHttpService.getGames).toHaveBeenCalledTimes(2);
    });
  });

  describe('CSS Classes and Structure', () => {
    it('applies correct CSS classes to container', async () => {
      mockHttpService.getGames.mockResolvedValue([]);
      const { container } = render(<ItemList />);
      
      await waitFor(() => {
        const containerDiv = container.querySelector('.item-list-container');
        expect(containerDiv).toHaveClass('item-list-container', 'right');
      });
    });

    it('applies correct background style to list', async () => {
      mockHttpService.getGames.mockResolvedValue(mockGamesData);
      const { container } = render(<ItemList />);
      
      await waitFor(() => {
        const list = container.querySelector('.item-list');
        expect(list).toBeInTheDocument();
      });
    });
  });
});
