import queryClient from "@modules/queryClient";
import { type EnginePosition, analyzeGame, saveGameAnalysis } from "@services/gameAnalysis";
import type { AnalyzedPosition } from "@utilities/gameAnalysis";
import type { GameReference } from "@utilities/studiedMoves";
import { defineStore } from "pinia";
import { ref, shallowRef } from "vue";

interface GameAnalysisJob extends GameReference {
  // undefined until the engine gets there, which is last for the first position
  positions: (AnalyzedPosition | undefined)[];
}

interface GameAnalysisFailure extends GameReference {
  message: string;
}

export const GAME_ANALYSIS_QUERY_KEY = "game-analysis";
export const getGameAnalysisQueryKey = ({ source, gameId }: GameReference) => [GAME_ANALYSIS_QUERY_KEY, source, gameId];

/**
 * Runs one analysis at a time, independent of the page that started it.
 */
export const useGameAnalysisJob = defineStore("gameAnalysisJob", () => {
  const job = shallowRef<GameAnalysisJob>();
  const failure = ref<GameAnalysisFailure>();
  let controller: AbortController | undefined;

  async function start({ source, gameId }: GameReference, game: EnginePosition[]) {
    if (job.value) throw new Error("Another game is still being analyzed");

    const reference = { source, gameId };
    const { signal } = (controller = new AbortController());
    failure.value = undefined;
    job.value = { ...reference, positions: game.map(() => undefined) };
    let message = "Stockfish quit unexpectedly.";

    try {
      const analysis = await analyzeGame(game, {
        signal,
        onProgress: (positions) => (job.value = { ...reference, positions }),
      });
      message = "The result couldn’t be saved.";
      await saveGameAnalysis(reference, analysis);
      queryClient.setQueryData(getGameAnalysisQueryKey(reference), analysis);
    } catch (error) {
      if (signal.aborted) return;
      console.error("Could not analyze the game", error);
      failure.value = { ...reference, message };
    } finally {
      job.value = undefined;
    }
  }

  function cancel() {
    controller?.abort();
  }

  return { job, failure, start, cancel };
});
