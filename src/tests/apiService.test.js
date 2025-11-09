import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import apiService, { gameService, handService, cardService } from "../services/apiService";
import API_CONFIG from "../config/api";

// Mock de fetch
global.fetch = vi.fn();

describe("apiService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    console.log = vi.fn();
    console.error = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("gameService", () => {
    describe("create", () => {
      it("crea una partida correctamente", async () => {
        const mockResponse = { game_id: "game123", success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const gameData = { player_id: 1, max_players: 4 };
        const result = await gameService.create(gameData);

        expect(global.fetch).toHaveBeenCalledWith(
          `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.GAME.CREATE}`,
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify(gameData),
          })
        );

        expect(result).toEqual(mockResponse);
      });
    });

    describe("join", () => {
      it("se une a una partida correctamente", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const joinData = { game_id: "game123", player_id: 1 };
        const result = await gameService.join(joinData);

        expect(global.fetch).toHaveBeenCalledWith(
          `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.GAME.JOIN}`,
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify(joinData),
          })
        );

        expect(result).toEqual(mockResponse);
      });
    });

    describe("list", () => {
      it("lista todas las partidas", async () => {
        const mockResponse = [{ id: "game1" }, { id: "game2" }];
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await gameService.list();

        expect(global.fetch).toHaveBeenCalledWith(
          `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.GAME.LIST}`,
          expect.objectContaining({
            method: "GET",
          })
        );

        expect(result).toEqual(mockResponse);
      });
    });

    describe("start", () => {
      it("inicia una partida correctamente", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await gameService.start({
          game_id: "game123",
          host_id: 1,
        });

        expect(global.fetch).toHaveBeenCalledWith(
          `${API_CONFIG.BASE_URL}/game/start-game/game123`,
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({ host_id: 1 }),
          })
        );

        expect(result).toEqual(mockResponse);
      });

      it("maneja el error de 'partida ya comenzada' con mensaje específico", async () => {
        global.fetch.mockResolvedValueOnce({
          ok: false,
          status: 400,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ detail: "La partida ya ha comenzado" }),
        });

        await expect(
          gameService.start({ game_id: "game123", host_id: 1 })
        ).rejects.toThrow("GAME_ALREADY_STARTED");
      });

      it("lanza error normal para otros errores", async () => {
        global.fetch.mockResolvedValueOnce({
          ok: false,
          status: 500,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => ({ detail: "Internal server error" }),
        });

        await expect(
          gameService.start({ game_id: "game123", host_id: 1 })
        ).rejects.toThrow("Internal server error");
      });
    });

    describe("finishGame", () => {
      it("finaliza una partida correctamente", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await gameService.finishGame({
          gameId: "game123",
          playerId: 1,
        });

        expect(global.fetch).toHaveBeenCalledWith(
          `${API_CONFIG.BASE_URL}/game/game123/finish-game`,
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({ playerId: 1 }),
          })
        );

        expect(result).toEqual(mockResponse);
      });
    });

    describe("quitGame", () => {
      it("abandona una partida correctamente", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await gameService.quitGame({
          gameId: "game123",
          playerId: 1,
        });

        expect(global.fetch).toHaveBeenCalledWith(
          `${API_CONFIG.BASE_URL}/game/game123/leave?player_id=1`,
          expect.objectContaining({
            method: "POST",
            body: null,
          })
        );

        expect(result).toEqual(mockResponse);
      });
    });

    describe("cancelGame", () => {
      it("cancela una partida correctamente", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await gameService.cancelGame({
          gameId: "game123",
          playerId: 1,
        });

        expect(global.fetch).toHaveBeenCalled();
        expect(result).toEqual(mockResponse);
      });
    });

    describe("endTurn", () => {
      it("finaliza el turno correctamente", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await gameService.endTurn({
          gameId: "game123",
          playerId: 1,
        });

        expect(global.fetch).toHaveBeenCalledWith(
          `${API_CONFIG.BASE_URL}/game/end-turn`,
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({ game_id: "game123", player_id: 1 }),
          })
        );

        expect(result).toEqual(mockResponse);
      });
    });

    describe("getTurn", () => {
      it("obtiene información del turno", async () => {
        const mockResponse = { current_player: 1 };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await gameService.getTurn("game123");

        expect(global.fetch).toHaveBeenCalledWith(
          `${API_CONFIG.BASE_URL}/game/game123/turns`,
          expect.objectContaining({
            method: "GET",
          })
        );

        expect(result).toEqual(mockResponse);
      });
    });

    describe("playSet", () => {
      it("juega un set correctamente", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await gameService.playSet({
          game_id: "game123",
          player_id: 1,
          card_ids: [1, 2, 3],
        });

        expect(global.fetch).toHaveBeenCalled();
        expect(result).toEqual(mockResponse);
      });
    });

    describe("stealSet", () => {
      it("roba un set correctamente", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await gameService.stealSet({
          game_id: "game123",
          player_id: 1,
          target_player_id: 2,
          set_index: 0,
        });

        expect(global.fetch).toHaveBeenCalledWith(
          `${API_CONFIG.BASE_URL}/game/game123/sets/steal`,
          expect.objectContaining({
            method: "POST",
          })
        );

        expect(result).toEqual(mockResponse);
      });
    });

    describe("getSets", () => {
      it("obtiene los sets de la partida", async () => {
        const mockResponse = [{ cards: [1, 2, 3] }];
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          text: async () => JSON.stringify(mockResponse),
        });

        const result = await gameService.getSets({
          gameId: "game123",
          playerId: 1,
        });

        expect(result).toEqual(mockResponse);
      });

      it("maneja respuesta vacía en getSets", async () => {
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          text: async () => "",
        });

        const result = await gameService.getSets({
          gameId: "game123",
          playerId: 1,
        });

        expect(result).toEqual([]);
      });
    });

    describe("AddCartToSet", () => {
      it("agrega carta a set existente con carta normal", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await gameService.AddCartToSet({
          game_id: "game123",
          player_id: 1,
          card_ids: ["Card1"],
          target_set_index: 0,
        });

        expect(result).toEqual(mockResponse);
      });

      it("usa endpoint especial para Ariadne Oliver", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await gameService.AddCartToSet({
          game_id: "game123",
          player_id: 1,
          card_ids: ["Ariadne Oliver"],
          target_set_index: 0,
        });

        expect(global.fetch).toHaveBeenCalled();
        expect(result).toEqual(mockResponse);
      });
    });
  });

  describe("handService", () => {
    describe("get", () => {
      it("obtiene las cartas del jugador", async () => {
        const mockResponse = { cards: [1, 2, 3] };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await handService.get(1, "game123");

        expect(global.fetch).toHaveBeenCalled();
        expect(result).toEqual(mockResponse);
      });
    });

    describe("discard", () => {
      it("descarta cartas usando card_ids", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await handService.discard({
          gameId: "game123",
          playerId: 1,
          card_ids: [1, 2],
        });

        expect(global.fetch).toHaveBeenCalledWith(
          `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.HAND.DISCARD}`,
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({
              game_id: "game123",
              player_id: 1,
              card_ids: ["1", "2"],
            }),
          })
        );

        expect(result).toEqual(mockResponse);
      });

      it("descarta cartas usando cards con objetos", async () => {
        const mockResponse = { success: true };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await handService.discard({
          gameId: "game123",
          playerId: 1,
          cards: [{ id: 1 }, { id: 2 }],
        });

        expect(result).toEqual(mockResponse);
      });
    });
  });

  describe("cardService", () => {
    describe("drawFromDeck", () => {
      it("roba carta del mazo", async () => {
        const mockResponse = { card: { id: 1 } };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await cardService.drawFromDeck({
          gameId: "game123",
          playerId: 1,
        });

        expect(global.fetch).toHaveBeenCalled();
        expect(result).toEqual(mockResponse);
      });
    });

    describe("takeFromDraft", () => {
      it("toma carta del draft", async () => {
        const mockResponse = { card: { id: 1 } };
        global.fetch.mockResolvedValueOnce({
          ok: true,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => mockResponse,
        });

        const result = await cardService.takeFromDraft({
          gameId: "game123",
          playerId: 1,
          draftIndex: 0,
        });

        expect(global.fetch).toHaveBeenCalledWith(
          `${API_CONFIG.BASE_URL}/game/take-draft-card`,
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({
              game_id: "game123",
              player_id: 1,
              draft_index: 0,
            }),
          })
        );

        expect(result).toEqual(mockResponse);
      });
    });
  });

  describe("error handling", () => {
    it("maneja errores de conexión", async () => {
      global.fetch.mockRejectedValueOnce(new Error("Network error"));

      await expect(gameService.list()).rejects.toThrow(/Error de conexión/);
    });

    it("maneja respuestas de error JSON", async () => {
      global.fetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ detail: "Bad request" }),
      });

      await expect(gameService.list()).rejects.toThrow("Bad request");
    });

    it("maneja respuestas de error texto", async () => {
      global.fetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        headers: new Headers({ "content-type": "text/plain" }),
        text: async () => "Server error",
      });

      await expect(gameService.list()).rejects.toThrow();
    });

    it("maneja respuestas exitosas sin content-type JSON", async () => {
      global.fetch.mockResolvedValueOnce({
        ok: true,
        headers: new Headers({ "content-type": "text/plain" }),
        text: async () => "OK",
      });

      const result = await gameService.list();
      expect(result).toBe("OK");
    });
  });

  describe("apiService export", () => {
    it("exporta todos los servicios correctamente", () => {
      expect(apiService.game).toBeDefined();
      expect(apiService.hand).toBeDefined();
      expect(apiService.cards).toBeDefined();
    });
  });
});
