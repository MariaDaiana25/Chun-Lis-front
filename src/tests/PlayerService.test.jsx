import { describe, it, expect, vi, beforeEach } from "vitest";
import { playerService, ApiError } from "../services/playerService";
import API_CONFIG from "../config/api.js";

describe("playerService", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it("register: registra un jugador correctamente", async () => {
        const mockResponse = { id: 1, name: "Agustin", birthdate: "2000-01-01" };
        vi.spyOn(global, "fetch").mockResolvedValueOnce({
            ok: true,
            headers: { get: () => "application/json" },
            json: async () => mockResponse,
        });
        const result = await playerService.register({
            name: "Agustin",
            birthdate: "2000-01-01",
        });
        expect(result).toEqual(mockResponse);
        expect(global.fetch).toHaveBeenCalledWith(
            `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.PLAYER.REGISTER}`,
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify({ name: "Agustin", birthdate: "2000-01-01" }),
                headers: expect.objectContaining({ "Content-Type": "application/json" }),
            })
        );
    });

    it("register: lanza ApiError si la API responde con error texto", async () => {
        vi.spyOn(global, "fetch").mockResolvedValueOnce({
            ok: false,
            status: 500,
            headers: { get: () => "text/plain" },
            text: async () => "Error del servidor",
        });
        await expect(
            playerService.register({ name: "Agustin", birthdate: "2000-01-01" })
        ).rejects.toMatchObject({
            message: "Error del servidor",
            status: 500,
        });
    });

    it("register: lanza ApiError si hay fallo de conexión", async () => {
        vi.spyOn(global, "fetch").mockRejectedValueOnce(new Error("Network failed"));

        await expect(
            playerService.register({ name: "Agustin", birthdate: "2000-01-01" })
        ).rejects.toMatchObject({
            message: expect.stringContaining("Error de conexión"),
            status: 0,
            data: expect.objectContaining({ originalError: expect.any(Error) }),
        });
    });
});
