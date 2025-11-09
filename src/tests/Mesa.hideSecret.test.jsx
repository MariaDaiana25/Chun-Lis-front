import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';

// Mocks
vi.mock('react-router-dom', () => ({
  useParams: () => ({}),
  useNavigate: () => vi.fn(),
}));

const mockLoadSecrets = vi.fn();
const mockRefreshPlayedSets = vi.fn();

vi.mock('../hooks/useMesaGame.js', () => ({
  useMesaGame: () => ({
    state: {
      myHand: [],
      selected: [],
      remainingDeck: [],
      finished: false,
      winner: null,
      currentPlayerName: null,
      isMyTurn: true,
      loading: false,
      error: null,
      mesaSets: [],
      draftCards: [],
      draftLoading: false,
      draftError: null,
      mySecrets: ['Secret A', 'Normal Secret'],
      showTurnEnded: false,
      myRole: null,
      murdererInfo: null,
      accompliceInfo: null,
      allPlayersSecrets: {},
    },
    actions: {
      onReponer: vi.fn(),
      onDescartar: vi.fn(),
      onJugarSet: vi.fn(),
      onEndTurn: vi.fn(),
      onAddCardSet: vi.fn(),
      refreshPlayedSets: mockRefreshPlayedSets,
      setDraftCards: vi.fn(),
      loadAllPlayersSecrets: vi.fn(),
      loadSecrets: mockLoadSecrets,
      onJugarEvent: vi.fn(),
      cancelEvent: vi.fn(),
      takeDraftCard: vi.fn(),
      toggleDraftSelect: vi.fn(),
      toggleSelected: vi.fn(),
    },
    helpers: { HAND_TARGET: 3, normalizeCards: (c) => c },
  }),
}));

// Mock secretService (create mock inside factory so it's available before hoisting)
vi.mock('../services/secretService.js', () => {
  const hide = vi.fn().mockResolvedValue({ success: true });
  return {
    secretService: { hide },
    default: { hide }
  };
});

// Mock WSService (create send mock inside factory)
vi.mock('../services/WSService.js', () => {
  const send = vi.fn();
  return {
    default: { on: vi.fn(), off: vi.fn(), connect: vi.fn(), send }
  };
});

// Provide a fetch mock to return revealed indexes when Mesa loads
global.fetch = vi.fn((url) => {
  if (url.includes('/secretos?player_id=')) {
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ revealed_secret_indexes: [1], secrets: ['Secret A'] }) });
  }
  if (url.includes('/player/game/')) {
    return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
  }
  return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
});

import Mesa from '../pages/Mesa.jsx';

afterEach(() => {
  vi.restoreAllMocks();
});

test('user can select revealed secret and hide it (Mesa flow)', async () => {
  render(<Mesa gameId="g1" playerId={1} />);

  // Wait for PlayerHand secrets to render
  await waitFor(() => expect(screen.getByAltText('Secreto 2')).toBeInTheDocument());

  // Click the second secret (index 1)
  fireEvent.click(screen.getByAltText('Secreto 2'));

  // The floating button to hide should appear (since fetch provided revealed index [1])
  await waitFor(() => expect(screen.getByText(/Ocultar mi Secreto|Revelar mi Secreto/i)).toBeInTheDocument());

  // Find the 'Ocultar mi Secreto' button specifically
  const hideButton = screen.getByText((content) => /Ocultar mi Secreto/i.test(content));
  expect(hideButton).toBeInTheDocument();

  // Click hide -> opens confirm modal
  fireEvent.click(hideButton);

  // Confirm modal should show
  await waitFor(() => expect(screen.getByText(/¿Ocultar tu secreto\?/i)).toBeInTheDocument());

  const confirm = screen.getByText(/Sí, ocultar/i);
  fireEvent.click(confirm);

  // Expect secretService.hide to have been called with correct args
  await waitFor(async () => {
    // import the mocked module to access the spy (dynamic import works with ESM)
    const svc = await import('../services/secretService.js');
    expect(svc.secretService.hide).toHaveBeenCalled();
    const callArgs = svc.secretService.hide.mock.calls[0][0];
    expect(callArgs).toMatchObject({ game_id: 'g1', player_id: 1, secret: 'Normal Secret' });
  });

  // Expect WSService.send to be attempted
  const ws = await import('../services/WSService.js');
  expect(ws.default.send).toHaveBeenCalled();
});
