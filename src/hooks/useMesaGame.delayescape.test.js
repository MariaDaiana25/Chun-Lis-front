// src/hooks/useMesaGame.delayescape.test.js

import { renderHook, act, waitFor } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';

// Mock env
Object.defineProperty(import.meta, 'env', {
    value: { VITE_API_BASE_URL: 'http://localhost:8000' },
    writable: true,
});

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

describe('useMesaGame - Delay the murderer\'s escape', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.runOnlyPendingTimers();
        vi.useRealTimers();
    });

    it('al jugar la carta Delay the murderer\'s escape!, mueve hasta 5 cartas del descarte al mazo y remueve la carta del juego', async () => {
        gameService.playEventCard.mockResolvedValueOnce({
            effect_applied: { phase: 'completed', cards_moved: 5, removed_from_game: true },
        });
        // Mock initial hand with Delay the murderer
        handService.get.mockResolvedValueOnce({
            cards: [
                { id: 'delay', t: "Delay the murderer's escape!", fromServer: true },
                { id: 'A', t: 'A', fromServer: true },
            ]
        });

        const { result } = renderHook(() => useMesaGame({ gameId: '1', playerId: 1 }));

        // Wait for initial hand to be loaded
        await waitFor(() => {
            expect(result.current.state.myHand.length).toBeGreaterThan(0);
        });

        await act(async () => {
            result.current.actions.toggleSelected('delay');
            await result.current.actions.onJugarEvent();
        });

        expect(gameService.playEventCard).toHaveBeenCalledWith({
            gameId: '1',
            playerId: 1,
            cardName: "Delay the murderer's escape!",
            extraData: {},
        });
        expect(handService.get).toHaveBeenCalledWith(1, '1');
        expect(result.current.state.myHand.find(c => c.t === "Delay the murderer's escape!")).toBeUndefined();
    });
});
