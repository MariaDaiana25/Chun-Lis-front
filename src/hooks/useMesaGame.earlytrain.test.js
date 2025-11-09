// src/hooks/useMesaGame.earlytrain.test.js

// --- Mock de import.meta.env (debe ir antes que cualquier import) ---
Object.defineProperty(import.meta, 'env', {
  value: { VITE_API_BASE_URL: 'http://localhost:8000' },
  writable: true,
});

import { renderHook, act, waitFor } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

vi.mock('../services/apiService', () => ({
  gameService: {
    playEventCard: vi.fn(),
  },
  handService: {
    get: vi.fn(),
    discard: vi.fn(),
  },
  cardService: {
    drawFromDeck: vi.fn().mockResolvedValue({ player_hand: ['A', 'B', 'C', 'D', 'E'] }),
  },
}));

import { useMesaGame } from './useMesaGame';
import { gameService, handService } from '../services/apiService';

describe('useMesaGame - Early train to paddington', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('al jugar la carta Early train to paddington, mueve 6 cartas del mazo al descarte y remueve la carta del juego', async () => {
    gameService.playEventCard.mockResolvedValueOnce({
      effect_applied: { phase: 'completed', cards_moved: 6, removed_from_game: true },
    });
    // Mock initial hand with Early train
    handService.get.mockResolvedValueOnce({
      cards: [
        { id: 'early', t: 'Early train to Paddington', fromServer: true },
        { id: 'A', t: 'A', fromServer: true },
      ]
    });

    const { result } = renderHook(() => useMesaGame({ gameId: '1', playerId: 1 }));

    // Wait for initial hand to be loaded
    await waitFor(() => {
      expect(result.current.state.myHand.length).toBeGreaterThan(0);
    });

    await act(async () => {
      result.current.actions.toggleSelected('early');
      await result.current.actions.onJugarEvent();
    });

    expect(gameService.playEventCard).toHaveBeenCalledWith({
      gameId: '1',
      playerId: 1,
      cardName: 'Early train to Paddington',
      extraData: {},
    });
    expect(handService.get).toHaveBeenCalledWith(1, '1');
    expect(result.current.state.myHand.find(c => c.t === 'Early train to Paddington')).toBeUndefined();
  });

  it('al descartar Early train to paddington, se remueve del juego (no va al descarte)', async () => {
    gameService.playEventCard.mockResolvedValueOnce({
      effect_applied: { phase: 'completed', removed_from_game: true },
    });
    handService.get.mockResolvedValueOnce({
      cards: [
        { id: 'early', t: 'Early train to Paddington', fromServer: true },
        { id: 'A', t: 'A', fromServer: true },
      ]
    });
    handService.discard.mockResolvedValueOnce({});

    const { result } = renderHook(() => useMesaGame({ gameId: '1', playerId: 1 }));

    await waitFor(() => {
      expect(result.current.state.myHand.length).toBeGreaterThan(0);
    });

    await act(async () => {
      result.current.actions.toggleSelected('early');
      await result.current.actions.onDescartar();
    });

    expect(gameService.playEventCard).toHaveBeenCalledWith({
      gameId: '1',
      playerId: 1,
      cardName: 'Early train to Paddington',
      extraData: {},
    });
    expect(handService.get).toHaveBeenCalledWith(1, '1');
    expect(result.current.state.myHand.find(c => c.t === 'Early train to Paddington')).toBeUndefined();
  });
});