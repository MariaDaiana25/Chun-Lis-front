
import { renderHook, act } from '@testing-library/react';
import { vi } from 'vitest';
import useMesaGame from './useMesaGame';

vi.mock('../services/apiService', () => ({
    game: {
        playEventCard: vi.fn(),
    },
    hand: {
        get: vi.fn(),
    },
}));

const { game, hand } = require('../services/apiService');

describe('useMesaGame - Look into the ashes', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('al seleccionar una carta del descarte y confirmar, la agrega a la mano', async () => {
        // Simula backend: playEventCard para tomar carta
        game.playEventCard.mockResolvedValueOnce({
            effect_applied: { phase: 'completed', card_taken: 'C' },
        });
        // Simula backend: get mano actualizada
        hand.get.mockResolvedValueOnce(['A', 'B', 'C', 'D', 'E', 'C']);

        const { result } = renderHook(() => useMesaGame({ gameId: '1', playerId: 1 }));

        // Simula que pendingDiscardCard está seteado (como si se hubiera abierto el modal)
        act(() => {
            result.current.setPendingDiscardCard({ card: { t: 'Look into the ashes' } });
        });

        // Ejecuta handler de pick
        await act(async () => {
            await result.current.handlePickDiscardCard('C');
        });

        // Espera a que la mano se actualice
        expect(game.playEventCard).toHaveBeenCalledWith({
            gameId: '1',
            playerId: 1,
            cardName: 'Look into the ashes',
            extraData: { card_selection: 'C' },
        });
        expect(hand.get).toHaveBeenCalledWith(1, '1');
        // La carta C debería estar en la mano
        expect(result.current.hand).toContain('C');
    });
})
