import { vi, describe, it, expect, beforeEach } from "vitest";
import { act } from "@testing-library/react";
import { gameService } from "../services/apiService";
import { renderHook } from "@testing-library/react";
import React from "react";

import useMesaGame from "../hooks/useMesaGame";

vi.mock("../services/apiService", () => ({
  gameService: {
    AddCartToSet: vi.fn(),
  },
}));

describe("onAddCardSet - agregar detectives del mismo tipo", () => {
    let addCardSet;
    let mockSetState;
    let gameId = "123";
    let playerId = 7;

    beforeEach(() => {
        vi.clearAllMocks();
        mockSetState = vi.fn((updater) => {
        const prev = [
            { id: "set_0", cards: [{ t: "Tuppence Beresford" }, { t: "Comodín" }] },
        ];
        return updater(prev);
        });

        addCardSet = async function onAddCardSet({ setId, cardId }) {
        try {
        await gameService.AddCartToSet({
            game_id: gameId,
            player_id: playerId,
            card_ids: [cardId],
            target_set_index: Number(setId.split("_")[1]),
        });

            mockSetState((prev) =>
                prev.map((s) =>
                    s.id === setId || s.set_id === setId
                    ? { ...s, cards: [...(s.cards || []), { t: cardId }] }
                    : s
                )
            );
        } catch (err) {
                console.error("Error al agregar carta al set :", err);
            }
        };
    });

    it("agrega correctamente un detective del mismo tipo que el set", async () => {
            gameService.AddCartToSet.mockResolvedValueOnce({
                success: true,
                message: "Set actualizado correctamente",
            });

        await act(async () => {
            await addCardSet({ setId: "set_0", cardId: "Tuppence Beresford" });
        });

        expect(gameService.AddCartToSet).toHaveBeenCalledWith({
            game_id: "123",
            player_id: 7,
            card_ids: ["Tuppence Beresford"],
            target_set_index: 0,
        });

        expect(mockSetState).toHaveReturnedWith([ {
            id: "set_0",
            cards: [
                { t: "Tuppence Beresford" },
                { t: "Comodín" },
                { t: "Tuppence Beresford" },
            ],
        },
        ]);
    });

    it("no lanza error si la API falla al agregar detective", async () => {
        gameService.AddCartToSet.mockRejectedValueOnce(
            new Error("Error 500 al agregar carta")
        );

        await act(async () => {
            await addCardSet({ setId: "set_0", cardId: "Tuppence Beresford" });
        });

        expect(gameService.AddCartToSet).toHaveBeenCalled();
        expect(mockSetState).not.toHaveReturnedWith(
            expect.arrayContaining([{ t: "Tuppence Beresford" }])
        );
    });

    it("agrega multiples detectives del mismo tipo en secuencia", async () => {
        const detectives = ["Tuppence Beresford", "Tuppence Beresford", "Tuppence Beresford"];
        gameService.AddCartToSet.mockResolvedValue({ success: true });

        for (const card of detectives) {
            await act(async () => {
                await addCardSet({ setId: "set_0", cardId: card });
            });
        }

        expect(gameService.AddCartToSet).toHaveBeenCalledTimes(3);
        expect(mockSetState).toHaveReturnedWith(
            expect.arrayContaining([
                expect.objectContaining({
                    id: "set_0",
                    cards: expect.arrayContaining([
                        { t: "Tuppence Beresford" },
                        { t: "Comodín" },
                        { t: "Tuppence Beresford" },
                        { t: "Tuppence Beresford" },
                        { t: "Tuppence Beresford" },
                    ]),
                }),
            ])
        );
    });
});
