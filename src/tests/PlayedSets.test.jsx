import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import React from "react";
import PlayedSets from "../components/mesa/PlayedSets";

// ========== MOCKS de módulos usados por el hook ==========
vi.mock("../config/api.js", () => ({
  default: {
    BASE_URL: "http://test.local",
    ENDPOINTS: {
      GAME: {
        SECRETS_GET: (gid, pid) => `/game/${gid}/secrets?player_id=${pid}`,
        SECRETS_REVEAL: (gid) => `/game/${gid}/secrets/reveal`,
      },
    },
  },
}));

vi.mock("../services/apiService.js", () => ({
  handService: {
    get: vi.fn(() => Promise.resolve({ cards: [] })), // mano vacía ok
    discard: vi.fn(() => Promise.resolve({ ok: true })),
  },
  cardService: {
    drawFromDeck: vi.fn(() =>
      Promise.resolve({ player_hand: [], remaining_deck: 10 })
    ),
  },
  gameService: {
    start: vi.fn(() => Promise.resolve({ ok: true })),
    endTurn: vi.fn(() => Promise.resolve({ ok: true })),
    playSet: vi.fn(() => Promise.resolve({ ok: true })),
  },
}));

// Importamos el hook después de los mocks
import { useMesaGame } from "../hooks/useMesaGame";

// ========== Helper fetch JSON ==========
function mockJsonResponse(status, bodyObj, extraHeaders = {}) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 404 ? "Not Found" : "OK",
    headers: new Headers({ "content-type": "application/json", ...extraHeaders }),
    text: () => Promise.resolve(JSON.stringify(bodyObj)),
  });
}

// ========== Contenedor para probar el hook + componente ==========
function PlayedSetsWithHook({ gameId, playerId }) {
  const { state } = useMesaGame({ gameId, playerId });
  return (
    <PlayedSets
      grouped={state.playedSetsGrouped}
      loading={state.playedSetsLoading}
      error={state.playedSetsError}
    />
  );
}

// ========== TESTS SOLO PRESENTACIONAL ==========
describe("PlayedSets (presentacional)", () => {
  it("muestra estado de carga cuando loading=true", () => {
    render(<PlayedSets loading={true} />);
    expect(screen.getByText(/Cargando sets jugados/i)).toBeInTheDocument();
  });

  it("muestra error cuando viene error (y no está cargando)", () => {
    render(<PlayedSets loading={false} error="Not Found" />);
    expect(screen.getByText(/Error:\s*Not Found/i)).toBeInTheDocument();
  });

  it("muestra vacío cuando no hay grouped (y no hay loading ni error)", () => {
    render(<PlayedSets loading={false} error="" grouped={[]} />);
    expect(screen.getByText(/No se han jugado sets/i)).toBeInTheDocument();
  });

it("agrupa por jugador y muestra cartas con payload heterogéneo", () => {
  const grouped = [
    [
      "Lucy",
      [
        { id: "s1", createdAt: "2025-10-15T12:00:00Z", cards: ["Not So Fast!", "Hercule Poirot"] },
        { id: "s3", createdAt: "2025-10-15T12:05:00Z", cards: ["Another Victim"] },
      ],
    ],
    [
      "María",
      [
        { id: "s2", createdAt: "2025-10-15T12:02:00Z", cards: [{ t: "Card trade" }, { t: "Miss Marple" }] },
      ],
    ],
  ];

  render(<PlayedSets loading={false} error="" grouped={grouped} />);

  // sin emoji, más flexible
  expect(screen.getByText(/Lucy/i)).toBeInTheDocument();
  expect(screen.getByText(/María/i)).toBeInTheDocument();

  expect(screen.getAllByText(/2 set\(s\)/i).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/1 set\(s\)/i).length).toBeGreaterThan(0);

  expect(screen.getByText("Not So Fast!")).toBeInTheDocument();
  expect(screen.getByText("Hercule Poirot")).toBeInTheDocument();
  expect(screen.getByText("Another Victim")).toBeInTheDocument();
  expect(screen.getByText("Card trade")).toBeInTheDocument();
  expect(screen.getByText("Miss Marple")).toBeInTheDocument();
});
  it("propaga className extra en el contenedor", () => {
    const { container } = render(<PlayedSets className="extra-clase" />);
    const root = container.querySelector(".played-sets.extra-clase");
    expect(root).toBeTruthy();
  });

  it("muestra el botón 'Agregar carta' cuando se proporciona onAddCard", () => {
    const mockOnAddCard = vi.fn();
    const grouped = [
      ["Player1", [{ id: "s1", cards: ["Card1"] }]],
    ];
    const allSets = [{ id: "s1", cards: ["Card1"] }];

    render(
      <PlayedSets
        grouped={grouped}
        allSets={allSets}
        onAddCard={mockOnAddCard}
      />
    );

    expect(screen.getByText(/Agregar carta/i)).toBeInTheDocument();
  });

  it("muestra el chip 'Tu set' cuando el set pertenece al jugador actual", () => {
    const grouped = [
      ["Player1", [{ id: "s1", player_id: 1, cards: ["Card1"] }]],
    ];
    const allSets = [{ id: "s1", player_id: 1, cards: ["Card1"] }];

    render(
      <PlayedSets
        grouped={grouped}
        allSets={allSets}
        currentPlayerId={1}
        onAddCard={vi.fn()}
      />
    );

    expect(screen.getByText(/Tu set/i)).toBeInTheDocument();
  });

  it("muestra información de set robado cuando stolen es true", () => {
    const grouped = [
      [
        "Player1",
        [
          {
            id: "s1",
            player_id: 1,
            cards: ["Card1"],
            stolen: true,
            stolen_from_name: "Player2",
          },
        ],
      ],
    ];
    const allSets = [
      {
        id: "s1",
        player_id: 1,
        cards: ["Card1"],
        stolen: true,
        stolen_from_name: "Player2",
      },
    ];

    render(
      <PlayedSets
        grouped={grouped}
        allSets={allSets}
        currentPlayerId={1}
        onAddCard={vi.fn()}
      />
    );

    expect(screen.getByText(/Robado de Player2/i)).toBeInTheDocument();
  });

  it("muestra notificación de set robado cuando is_stolen_notification es true", () => {
    const grouped = [
      [
        "Player1",
        [
          {
            id: "s1",
            is_stolen_notification: true,
            stolen_by_name: "Player2",
            cards: ["Card1"],
          },
        ],
      ],
    ];
    const allSets = [
      {
        id: "s1",
        is_stolen_notification: true,
        stolen_by_name: "Player2",
        cards: ["Card1"],
      },
    ];

    render(
      <PlayedSets
        grouped={grouped}
        allSets={allSets}
        onAddCard={vi.fn()}
      />
    );

    expect(screen.getByText(/Tu set fue robado por Player2/i)).toBeInTheDocument();
  });

  it("no muestra botón de robo si el jugador no tiene 'Another Victim'", () => {
    const grouped = [
      ["Player1", [{ id: "s1", player_id: 2, cards: ["Card1"] }]],
    ];
    const allSets = [{ id: "s1", player_id: 2, cards: ["Card1"] }];

    render(
      <PlayedSets
        grouped={grouped}
        allSets={allSets}
        currentPlayerId={1}
        playerHand={[{ t: "Other Card" }]}
        onStealSet={vi.fn()}
        onAddCard={vi.fn()}
      />
    );

    expect(screen.queryByText(/Robar Set/i)).not.toBeInTheDocument();
  });

  it("detecta 'Another Victim' por serverId", () => {
    const grouped = [
      ["Player1", [{ id: "s1", player_id: 2, cards: ["Card1"] }]],
    ];
    const allSets = [{ id: "s1", player_id: 2, cards: ["Card1"] }];

    render(
      <PlayedSets
        grouped={grouped}
        allSets={allSets}
        currentPlayerId={1}
        playerHand={[{ serverId: "Another Victim" }]}
        onStealSet={vi.fn()}
        onAddCard={vi.fn()}
      />
    );

    expect(screen.getByText(/Robar Set/i)).toBeInTheDocument();
  });

  it("detecta 'Another Victim' por label", () => {
    const grouped = [
      ["Player1", [{ id: "s1", player_id: 2, cards: ["Card1"] }]],
    ];
    const allSets = [{ id: "s1", player_id: 2, cards: ["Card1"] }];

    render(
      <PlayedSets
        grouped={grouped}
        allSets={allSets}
        currentPlayerId={1}
        playerHand={[{ label: "Another Victim" }]}
        onStealSet={vi.fn()}
        onAddCard={vi.fn()}
      />
    );

    expect(screen.getByText(/Robar Set/i)).toBeInTheDocument();
  });

  it("muestra fecha de creación cuando createdAt está presente", () => {
    const grouped = [
      [
        "Player1",
        [{ id: "s1", createdAt: "2025-01-15T10:30:00Z", cards: ["Card1"] }],
      ],
    ];
    const allSets = [
      { id: "s1", createdAt: "2025-01-15T10:30:00Z", cards: ["Card1"] },
    ];

    const { container } = render(
      <PlayedSets
        grouped={grouped}
        allSets={allSets}
        onAddCard={vi.fn()}
      />
    );

    const timeElement = container.querySelector("time");
    expect(timeElement).toBeInTheDocument();
  });
});

// ========== TESTS DEL HOOK (vía contenedor) ==========
describe("PlayedSets + useMesaGame (auto-refresh de sets en init)", () => {
  let fetchSpy;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    cleanup();
  });

  it("renderiza vacío cuando el backend devuelve [] y envía X-Player-Id", async () => {
    // Ruteo de endpoints que el hook llama en init
    fetchSpy.mockImplementation((url, options = {}) => {
      const u = String(url);

      if (u.endsWith("/game/42/sets")) {
        // Este es el que nos importa para PlayedSets
        const hdrs = new Headers(options.headers || {});
        expect(hdrs.get("X-Player-Id")).toBe("7");
        return mockJsonResponse(200, []);
      }

      if (u.includes("/turns")) return mockJsonResponse(200, { current_player_id: 1, current_player_name: "Test" });
      if (u.includes("/decks")) return mockJsonResponse(200, { regular_deck_count: 10 });
      if (u.includes("/get-deck-top")) return mockJsonResponse(200, { top_cards: [] });
      if (u.includes("/secrets")) return mockJsonResponse(200, { secrets: [] });

      // fallback para cualquier otro fetch del hook
      return mockJsonResponse(200, {});
    });

    render(<PlayedSetsWithHook gameId={42} playerId={7} />);

    // Espera a que termine el fetch de sets
    await waitFor(() =>
      expect(screen.getByText(/No se han jugado sets/i)).toBeInTheDocument()
    );

    // Confirmamos que pegó al endpoint de sets
    expect(fetchSpy).toHaveBeenCalledWith(
      "http://test.local/game/42/sets",
      expect.objectContaining({
        headers: expect.objectContaining({ "X-Player-Id": "7" }),
      })
    );
  });

it("agrupa por jugador y muestra cartas con payload heterogéneo", async () => {
  const payload = [
    { player_id: 1, player_name: "Lucy", turn: 3, cards: ["Not So Fast!", "Hercule Poirot"] },
    { player_id: 2, player_name: "María", turn: 2, cards: [{ t: "Card trade" }, { t: "Miss Marple" }] },
    { player_id: 1, player_name: "Lucy", turn: 4, cards: ["Another Victim"] },
  ];

  fetchSpy.mockImplementation((url) => {
    const u = String(url);
    if (u.endsWith("/game/7/sets")) return mockJsonResponse(200, payload);
    if (u.includes("/turns")) return mockJsonResponse(200, { current_player_id: 1, current_player_name: "Lucy" });
    if (u.includes("/decks")) return mockJsonResponse(200, { regular_deck_count: 10 });
    if (u.includes("/get-deck-top")) return mockJsonResponse(200, { top_cards: [] });
    if (u.includes("/secrets")) return mockJsonResponse(200, { secrets: [] });
    return mockJsonResponse(200, {});
  });

  render(<PlayedSetsWithHook gameId={7} playerId={123} />);

  // ✅ sin emoji
  await screen.findByText(/Lucy/i);
  expect(screen.getByText(/María/i)).toBeInTheDocument();

  expect(screen.getAllByText(/2 set\(s\)/i).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/1 set\(s\)/i).length).toBeGreaterThan(0);

  expect(screen.getByText("Not So Fast!")).toBeInTheDocument();
  expect(screen.getByText("Hercule Poirot")).toBeInTheDocument();
  expect(screen.getByText("Another Victim")).toBeInTheDocument();
  expect(screen.getByText("Card trade")).toBeInTheDocument();
  expect(screen.getByText("Miss Marple")).toBeInTheDocument();
});


  it("muestra error cuando el backend responde 404 en /sets", async () => {
    fetchSpy.mockImplementation((url) => {
      const u = String(url);
      if (u.endsWith("/game/99/sets")) return mockJsonResponse(404, { detail: "Not Found" });
      if (u.includes("/turns")) return mockJsonResponse(200, { current_player_id: 1, current_player_name: "X" });
      if (u.includes("/decks")) return mockJsonResponse(200, { regular_deck_count: 10 });
      if (u.includes("/get-deck-top")) return mockJsonResponse(200, { top_cards: [] });
      if (u.includes("/secrets")) return mockJsonResponse(200, { secrets: [] });
      return mockJsonResponse(200, {});
    });

    render(<PlayedSetsWithHook gameId={99} playerId={5} />);

    await waitFor(() =>
      expect(screen.getByText(/Error:\s*Not Found/i)).toBeInTheDocument()
    );
  });
});