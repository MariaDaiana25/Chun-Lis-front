import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import secretService from "../services/secretService";
import API_CONFIG from "../config/api";

// Mock de fetch
global.fetch = vi.fn();

describe("secretService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    console.log = vi.fn();
    console.error = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("reveal", () => {
    it("llama a la API con los parámetros correctos usando secret", async () => {
      const mockResponse = { success: true, message: "Secreto revelado" };
      global.fetch.mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => mockResponse,
      });

      const result = await secretService.reveal({
        player_id: 1,
        game_id: "game123",
        secret: "Secret1",
      });

      expect(global.fetch).toHaveBeenCalledWith(
        `${API_CONFIG.BASE_URL}/game/game123/secrets/reveal`,
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Content-Type": "application/json",
            "X-Player-Id": "1",
          }),
          body: JSON.stringify({
            player_id: 1,
            game_id: "game123",
            secret: "Secret1",
          }),
        })
      );

      expect(result).toEqual(mockResponse);
    });

    it("llama a la API con secret_index cuando se proporciona", async () => {
      const mockResponse = { success: true };
      global.fetch.mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => mockResponse,
      });

      await secretService.reveal({
        player_id: 2,
        game_id: "game456",
        secret_index: 1,
      });

      expect(global.fetch).toHaveBeenCalledWith(
        `${API_CONFIG.BASE_URL}/game/game456/secrets/reveal`,
        expect.objectContaining({
          body: JSON.stringify({
            player_id: 2,
            game_id: "game456",
            secret_index: 1,
          }),
        })
      );
    });

    it("maneja errores de la API correctamente", async () => {
      global.fetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ detail: "Secreto no encontrado" }),
      });

      await expect(
        secretService.reveal({
          player_id: 1,
          game_id: "game123",
          secret: "Invalid",
        })
      ).rejects.toThrow("Secreto no encontrado");
    });
  });

  describe("hide", () => {
    it("llama a la API para ocultar un secreto", async () => {
      const mockResponse = { success: true };
      global.fetch.mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => mockResponse,
      });

      const result = await secretService.hide({
        player_id: 1,
        game_id: "game123",
        secret: "Secret1",
      });

      expect(global.fetch).toHaveBeenCalledWith(
        `${API_CONFIG.BASE_URL}/game/game123/secrets/hide`,
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "X-Player-Id": "1",
          }),
          body: JSON.stringify({
            player_id: 1,
            game_id: "game123",
            secret: "Secret1",
          }),
        })
      );

      expect(result).toEqual(mockResponse);
    });
  });

  describe("steal", () => {
    it("llama a la API para robar un secreto", async () => {
      const mockResponse = { success: true };
      global.fetch.mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => mockResponse,
      });

      const result = await secretService.steal({
        game_id: "game123",
        secret: "Secret1",
        destination_player: 2,
        origin_player: 1,
      });

      expect(global.fetch).toHaveBeenCalledWith(
        `${API_CONFIG.BASE_URL}/game/game123/secrets/steal`,
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "X-Player-Id": "1",
          }),
          body: JSON.stringify({
            game_id: "game123",
            secret: "Secret1",
            destination_player: 2,
            origin_player: 1,
          }),
        })
      );

      expect(result).toEqual(mockResponse);
    });
  });

  describe("getSecrets", () => {
    it("llama a la API para obtener los secretos de un jugador", async () => {
      const mockResponse = { secrets: ["S1", "S2", "S3"] };
      global.fetch.mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => mockResponse,
      });

      const result = await secretService.getSecrets({
        game_id: "game123",
        player_id: 1,
      });

      expect(global.fetch).toHaveBeenCalledWith(
        `${API_CONFIG.BASE_URL}/game/game123/secretos?player_id=1`,
        expect.objectContaining({
          method: "GET",
          headers: expect.objectContaining({
            "X-Player-Id": "1",
          }),
        })
      );

      expect(result).toEqual(mockResponse);
    });
  });

  describe("selectTarget", () => {
    it("llama a la API para seleccionar un jugador objetivo", async () => {
      const mockResponse = { success: true };
      global.fetch.mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => mockResponse,
      });

      const result = await secretService.selectTarget({
        game_id: "game123",
        player_id: 1,
        target_id: 2,
      });

      expect(global.fetch).toHaveBeenCalledWith(
        `${API_CONFIG.BASE_URL}/game/game123/action/select-player`,
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "X-Player-Id": "1",
          }),
          body: JSON.stringify({
            game_id: "game123",
            player_id: 1,
            target_id: 2,
          }),
        })
      );

      expect(result).toEqual(mockResponse);
    });
  });

  describe("error handling", () => {
    it("maneja errores de conexión", async () => {
      global.fetch.mockRejectedValueOnce(new Error("Network error"));

      await expect(
        secretService.reveal({
          player_id: 1,
          game_id: "game123",
          secret: "Secret1",
        })
      ).rejects.toThrow(/Error de conexión/);
    });

    it("maneja respuestas sin JSON correctamente", async () => {
      global.fetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        headers: new Headers({ "content-type": "text/plain" }),
        text: async () => "Internal Server Error",
      });

      await expect(
        secretService.reveal({
          player_id: 1,
          game_id: "game123",
          secret: "Secret1",
        })
      ).rejects.toThrow();
    });

    it("maneja respuestas exitosas sin content-type JSON", async () => {
      global.fetch.mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ "content-type": "text/plain" }),
        text: async () => "OK",
      });

      const result = await secretService.reveal({
        player_id: 1,
        game_id: "game123",
        secret: "Secret1",
      });

      expect(result).toBe("OK");
    });
  });

  describe("type conversions", () => {
    it("convierte player_id a número en reveal", async () => {
      const mockResponse = { success: true };
      global.fetch.mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => mockResponse,
      });

      await secretService.reveal({
        player_id: "123",
        game_id: 456,
        secret: "Secret1",
      });

      const callBody = JSON.parse(global.fetch.mock.calls[0][1].body);
      expect(typeof callBody.player_id).toBe("number");
      expect(callBody.player_id).toBe(123);
      expect(typeof callBody.game_id).toBe("string");
      expect(callBody.game_id).toBe("456");
    });

    it("convierte tipos correctamente en steal", async () => {
      const mockResponse = { success: true };
      global.fetch.mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => mockResponse,
      });

      await secretService.steal({
        game_id: 789,
        secret: "Secret1",
        destination_player: "2",
        origin_player: "1",
      });

      const callBody = JSON.parse(global.fetch.mock.calls[0][1].body);
      expect(typeof callBody.destination_player).toBe("number");
      expect(callBody.destination_player).toBe(2);
      expect(typeof callBody.origin_player).toBe("number");
      expect(callBody.origin_player).toBe(1);
    });
  });
});
