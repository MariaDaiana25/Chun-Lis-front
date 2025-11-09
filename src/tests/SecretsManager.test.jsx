import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import SecretsManager from '../components/SecretsManager';
import { vi } from 'vitest';

// Utility to mock sequential fetch responses
const mockFetchSequence = (responses) => {
  let call = 0;
  global.fetch = vi.fn(() => {
    const res = responses[call++] || responses[responses.length - 1];
    return Promise.resolve({ ok: true, json: () => Promise.resolve(res) });
  });
};

afterEach(() => {
  vi.restoreAllMocks();
});

test('shows loading then empty state when no secrets', async () => {
  // First fetch -> hidden secrets
  // Second fetch -> players list
  mockFetchSequence([
    { secrets: [] },
    []
  ]);

  render(<SecretsManager gameId="g1" playerId={1} onClose={() => {}} />);

  // Loading text appears
  expect(screen.getByText(/Cargando secretos/i)).toBeInTheDocument();

  // Wait for loading to finish and show empty messages
  await waitFor(() => expect(screen.getByText(/No tienes secretos ocultos/i)).toBeInTheDocument());
  expect(screen.getByText(/No has revelado ningún secreto/i)).toBeInTheDocument();
});

test('renders hidden and revealed secrets and handles hide flow', async () => {
  const hidden = ['Secret A'];
  const revealed = ["You're the Accomplice!!", 'Normal Secret'];

  // First fetch -> hidden secrets
  // Second fetch -> players list with currentPlayer having revealed_secrets
  mockFetchSequence([
    { secrets: hidden },
    [ { id: 1, revealed_secrets: { '1': revealed } } ],
    // After hide POST, reload secrets endpoint should return updated hidden list
    { secrets: [...hidden, 'Normal Secret'] },
    [ { id: 1, revealed_secrets: { '1': ["You're the Accomplice!!"] } } ]
  ]);

  // Spy on fetch to capture POST calls (the mock already returns ok)
  const fetchSpy = vi.spyOn(global, 'fetch');

  render(<SecretsManager gameId="g1" playerId={1} onClose={() => {}} />);

  // Wait for secrets to render
  await waitFor(() => expect(screen.getByText(/Secretos Ocultos/i)).toBeInTheDocument());

  // Hidden secret rendered (may appear multiple times: header and card label)
  expect(screen.getAllByText(/Oculto/i).length).toBeGreaterThan(0);

  // Revealed secrets: Accomplice (special) and Normal Secret
  expect(screen.getByText(/You're the Accomplice!!/i)).toBeInTheDocument();
  expect(screen.getByText(/Normal Secret/i)).toBeInTheDocument();

  // For the special accomplice secret, should show "No se puede ocultar"
  const noHide = screen.getAllByText(/No se puede ocultar/i)[0];
  expect(noHide).toBeInTheDocument();

  // For the normal secret, there should be an "Ocultar" button
  const hideButton = screen.getByRole('button', { name: /ocultar/i });
  expect(hideButton).toBeInTheDocument();

  // Click hide to open confirm modal
  fireEvent.click(hideButton);
  expect(screen.getByText(/Confirmar acción/i)).toBeInTheDocument();

  // Click confirm (Sí, ocultar)
  const confirmButton = screen.getByRole('button', { name: /sí, ocultar/i });
  fireEvent.click(confirmButton);

  // After confirming, the component will call POST to hide endpoint
  await waitFor(() => {
    // Find a POST call among fetch calls
    const postCall = fetchSpy.mock.calls.find(call => call[0].includes('/secrets/hide'));
    expect(postCall).toBeTruthy();
    const [, options] = postCall;
    expect(options.method).toBe('POST');
    const body = JSON.parse(options.body);
    expect(body.secret).toBe('Normal Secret');
    expect(body.player_id).toBe(1);
    expect(body.game_id).toBe('g1');
  });
});

test('getSecretImage returns correct image src via rendered img alt', async () => {
  // Return one hidden and one revealed (murderer)
  mockFetchSequence([
    { secrets: ['Other'] },
    [ { id: 2, revealed_secrets: { '2': ["You're the Murderer!!"] } } ]
  ]);

  render(<SecretsManager gameId="g2" playerId={2} onClose={() => {}} />);

  // Wait for the murderer revealed image to appear
  await waitFor(() => expect(screen.getByAltText("You're the Murderer!!")).toBeInTheDocument());
});
