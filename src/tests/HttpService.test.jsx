import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createHttpService } from "../services/HttpService";

describe("HttpService", () => {
    const mockFetch = vi.fn();
    const originalFetch = global.fetch;
    const originalLocalStorage = global.localStorage;

    beforeEach(() => {
        global.fetch = mockFetch;
        let store = {};
        global.localStorage = {
            getItem: (key) => store[key],
            setItem: (key, value) => (store[key] = value),
            clear: () => (store = {}),
        };
    });

    afterEach(() => {
        vi.clearAllMocks();
        global.localStorage = originalLocalStorage;
    });

    const service = createHttpService();

    // --- getGames ---
    it("debe obtener lista de partidas correctamente (getGames)", async () => {
        const mockResponse = [{ id: 1, name: "Partida 1" }];
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
    });

    const data = await service.getGames();
        expect(mockFetch).toHaveBeenCalledWith(
            expect.stringContaining("/game/list-games"),
            expect.any(Object)
        );
        expect(data).toEqual(mockResponse);
    });

    // --- Crear partida ---
    it("debe crear una partida con maxPlayers y privacidad correctos", async () => {
        const mockResponse = { id: 123, private: false };
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
        });
        const data = await service.createGame(4, true);
        expect(mockFetch).toHaveBeenCalledWith(
            expect.stringContaining("/game/create-game?"),
            expect.objectContaining({ method: "POST" })
        );
        expect(data).toEqual(mockResponse);
    });

    // --- unirse a parrtida sin player_id ---
    it("debe lanzar error si no hay player_id en localStorage", async () => {
        await expect(service.joinGame(10)).rejects.toThrow(
            "No hay jugador registrado. Debes registrarte primero."
        );
    });

    // --- joinGame: con player_id válido ---
    it("debe enviar player_id al unirse a una partida sin contraseña", async () => {
        global.localStorage.setItem("player_id", "42");
        const mockResponse = { success: true };
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
        });
        const data = await service.joinGame(999);
        expect(mockFetch).toHaveBeenCalledWith(
            expect.stringContaining("/game/join-game"),
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify({
                    game_id: 999,
                    player_id: 42,
                }),
            })
        );
        expect(data).toEqual(mockResponse);
    });

    // --- joinGame: con contraseña ---
    it("debe enviar contraseña al unirse a una partida protegida", async () => {
        global.localStorage.setItem("player_id", "42");
        const mockResponse = { success: true };
        mockFetch.mockResolvedValueOnce({
            ok: true,
            json: async () => mockResponse,
        });
        const data = await service.joinGame(999, "micontraseña123");
        expect(mockFetch).toHaveBeenCalledWith(
            expect.stringContaining("/game/join-game"),
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify({
                    game_id: 999,
                    player_id: 42,
                    password: "micontraseña123",
                }),
            })
        );
        expect(data).toEqual(mockResponse);
    });

    // --- Error HTTP con JSON ---
    it("debe lanzar error con mensaje detallado si el servidor responde con error JSON", async () => {
        mockFetch.mockResolvedValueOnce({
            ok: false,
            status: 400,
            json: async () => ({ detail: "Parametros invalidos" }),
        });
        await expect(service.getGames()).rejects.toThrow("Parametros invalidos");
    });

    // --- Error HTTP sin JSON (error de parseo) ---
    it("debe lanzar error generico si el servidor devuelve error no JSON", async () => {
        mockFetch.mockResolvedValueOnce({
            ok: false,
            status: 500,
            json: async () => {
                throw new Error("Invalid JSON");
            },
        });
        await expect(service.getGames()).rejects.toThrow("HTTP error! status: 500");
    });

    // --- Error de red ---
    it("debe lanzar error si fetch falla por red", async () => {
        mockFetch.mockRejectedValueOnce(new Error("Network error"));
            await expect(service.getGames()).rejects.toThrow("Network error");
        });
    });