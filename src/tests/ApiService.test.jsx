import { describe, it, expect, beforeEach, vi } from "vitest";
import apiService, { gameService } from "../services/apiService";


describe("apiService", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });
    it("gameService.create: lanza ApiError si la API responde con error", async () => {
        global.fetch = vi.fn(() =>
            Promise.resolve({
                ok: false,
                status: 400,
                headers: { get: () => "application/json" },
                json: () => Promise.resolve({ detail: "Error de prueba" }),
            })
        );
        await expect(
            apiService.game.create({ name: "Test" })
        ).rejects.toMatchObject({ message: "Error de prueba", status: 400 });
    });

    it("gameService.start: lanza GAME_ALREADY_STARTED si partida ya comenzó", async () => {
        global.fetch = vi.fn(() =>
            Promise.resolve({
                ok: false,
                status: 400,
                headers: { get: () => "application/json" },
                json: () => Promise.resolve({ detail: "La partida ya ha comenzado" }),
            })
        );
        await expect(
            apiService.game.start({ game_id: 1, host_id: 123 })
        ).rejects.toMatchObject({ message: "GAME_ALREADY_STARTED" });
    });

      /* ================= HAND ================= */
    it("handService.get: devuelve cartas correctamente", async () => {
        const mockCards = [{ id: 1, name: "Carta A" }];
        global.fetch = vi.fn(() =>
            Promise.resolve({
                ok: true,
                status: 200,
                headers: { get: () => "application/json" },
                json: () => Promise.resolve(mockCards),
            })
        );
        const result = await apiService.hand.get(1, 1);
        expect(result).toEqual(mockCards);
    });


      /* ================= CARDS ================= */
    it("cardService.drawFromDeck: devuelve carta correctamente", async () => {
        const mockCard = { id: 1, name: "Carta A" };
        global.fetch = vi.fn(() =>
            Promise.resolve({
                ok: true,
                status: 200,
                headers: { get: () => "application/json" },
                json: () => Promise.resolve(mockCard),
            })
        );
        const result = await apiService.cards.drawFromDeck({ gameId: 1, playerId: 1 });
        expect(result).toEqual(mockCard);
    });

    it("cardService.takeFromDraft: devuelve carta correctamente", async () => {
        const mockCard = { id: 2, name: "Carta B" };
        global.fetch = vi.fn(() =>
            Promise.resolve({
                ok: true,
                status: 200,
                headers: { get: () => "application/json" },
                json: () => Promise.resolve(mockCard),
            })
        );
        const result = await apiService.cards.takeFromDraft({ gameId: 1, playerId: 1, draftIndex: 0 });
        expect(result).toEqual(mockCard);
    });
});
