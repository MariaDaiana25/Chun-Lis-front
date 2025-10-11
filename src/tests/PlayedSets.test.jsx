import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import React from "react";
import PlayedSets from "../components/mesa/PlayedSets";

// Helpers para mockear fetch
function mockJsonResponse(status, bodyObj, extra = {}) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 404 ? "Not Found" : "OK",
    headers: new Headers({ "content-type": "application/json", ...(extra.headers || {}) }),
    text: () => Promise.resolve(JSON.stringify(bodyObj)),
  });
}

describe("PlayedSets", () => {
  let fetchSpy;

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    vi.useRealTimers();
    fetchSpy.mockRestore();
  });

  it("muestra estado de carga y luego vacío cuando el backend devuelve []", async () => {
    fetchSpy.mockImplementation(() => mockJsonResponse(200, []));
    render(<PlayedSets gameId={42} playerId={7} />);

    // loading
    expect(screen.getByText(/Cargando sets jugados/i)).toBeInTheDocument();

    // vacío
    await waitFor(() =>
      expect(screen.getByText(/No se han jugado sets/i)).toBeInTheDocument()
    );

    // se llamó a la ruta correcta
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const call = fetchSpy.mock.calls[0];
    expect(call[0]).toMatch(/\/game\/42\/sets$/);
  });

  it("muestra error cuando el backend responde 404", async () => {
    fetchSpy.mockImplementation(() =>
      mockJsonResponse(404, { detail: "Not Found" })
    );
    render(<PlayedSets gameId={99} playerId={5} />);

    await waitFor(() =>
      expect(screen.getByText(/Error:\s*Not Found/i)).toBeInTheDocument()
    );
  });

  it("agrupa por jugador y renderiza turnos y cartas", async () => {
    const payload = [
      {
        player_id: 1,
        player_name: "Lucy",
        turn: 3,
        cards: ["Not So Fast!", "Hercule Poirot"],
      },
      {
        player_id: 2,
        player_name: "María",
        turn: 2,
        cards: [{ t: "Card trade" }, { t: "Miss Marple" }],
      },
      {
        player_id: 1,
        player_name: "Lucy",
        turn: 4,
        cards: ["Another Victim"],
      },
    ];
    fetchSpy.mockImplementation(() => mockJsonResponse(200, payload));

    render(<PlayedSets gameId={7} playerId={123} />);

    // Se muestran los grupos por jugador con cantidad de sets
    await waitFor(() => expect(screen.getByText("👤 Lucy")).toBeInTheDocument());
    expect(screen.getByText("👤 María")).toBeInTheDocument();

    // Cantidades por grupo (Lucy tiene 2 sets, María 1)
    expect(screen.getAllByText(/2 set\(s\)/i).length + 0).toBeGreaterThan(0); // al menos uno con "2 set(s)"
    expect(screen.getAllByText(/1 set\(s\)/i).length + 0).toBeGreaterThan(0);

    // Turnos dentro de los sets
    expect(screen.getAllByText(/Turno 3/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Turno 4/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Turno 2/i).length).toBeGreaterThan(0);

    // Cartas
    expect(screen.getByText("Not So Fast!")).toBeInTheDocument();
    expect(screen.getByText("Hercule Poirot")).toBeInTheDocument();
    expect(screen.getByText("Card trade")).toBeInTheDocument();
    expect(screen.getByText("Miss Marple")).toBeInTheDocument();
    expect(screen.getByText("Another Victim")).toBeInTheDocument();
  });

  it("envía el header X-Player-Id", async () => {
    fetchSpy.mockImplementation(() => mockJsonResponse(200, []));
    render(<PlayedSets gameId={1234} playerId={777} />);

    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());

    const [, options] = fetchSpy.mock.calls[0];
    expect(options).toBeDefined();
    expect(options.headers).toBeDefined();
    // Headers puede ser objeto plano; normalizamos a Map para evaluar
    const headers = new Headers(options.headers);
    expect(headers.get("X-Player-Id")).toBe("777");
  });

it("refresca automáticamente cuando autoRefreshMs > 0 (timers reales)", async () => {
  // Timers reales (no useFakeTimers)
  fetchSpy
    .mockImplementationOnce(() =>
      mockJsonResponse(200, [
        { player_id: 1, player_name: "Lucy", turn: 1, cards: ["A"] },
      ])
    )
    .mockImplementationOnce(() =>
      mockJsonResponse(200, [
        { player_id: 1, player_name: "Lucy", turn: 1, cards: ["A"] },
        { player_id: 2, player_name: "María", turn: 2, cards: ["B"] },
      ])
    );

  render(<PlayedSets gameId={55} playerId={9} autoRefreshMs={80} />);

  await screen.findByText("👤 Lucy");
  // Esperá a que se dispare el polling real y llegue la 2ª llamada
  await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2), { timeout: 5000 });
  await screen.findByText("👤 María");
}, 15000);
; // timeout más amplio por las espera);
});
