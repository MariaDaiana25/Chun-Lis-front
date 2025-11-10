import { useCallback } from "react";
import { gameService } from "../services/apiService.js";

// Minimal helper hook for calling submit vote and formatting payloads.
// This keeps the API call in one place and can be expanded later.
export function usePointYourSuspicions({ gameId, playerId }) {
  const submitVote = useCallback(
    async (votedPlayerId) => {
      // The backend expects playEventCard with extra_data.votes being an array
      // containing the voted player id(s). We call the gameService for this.
      try {
        await gameService.playEventCard({
          gameId,
          playerId,
          cardName: "Point your Suspicions",
          extraData: { votes: [votedPlayerId] },
        });
        return { ok: true };
      } catch (err) {
        console.error("Error submitting suspicion vote:", err);
        return { ok: false, error: err };
      }
    },
    [gameId, playerId]
  );

  return { submitVote };
}

export default usePointYourSuspicions;
