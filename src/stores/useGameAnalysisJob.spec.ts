import queryClient from "@modules/queryClient";
import type { analyzeGame as AnalyzeGame, saveGameAnalysis as SaveGameAnalysis } from "@services/gameAnalysis";
import type { GameAnalysis } from "@utilities/gameAnalysis";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getGameAnalysisQueryKey, useGameAnalysisJob } from "./useGameAnalysisJob";

const { analyzeGame, saveGameAnalysis } = vi.hoisted(() => ({
  analyzeGame: vi.fn<typeof AnalyzeGame>(),
  saveGameAnalysis: vi.fn<typeof SaveGameAnalysis>(),
}));
vi.mock("@services/gameAnalysis", () => ({ analyzeGame, saveGameAnalysis }));

const reference = { source: "lichess", gameId: "abcd1234" } as const;
const game = [{ fen: "start", ply: 0, enginePosition: "fen start" }];
const analysis: GameAnalysis = { engine: "Stockfish 19", positions: [{ score: { centipawns: 20 }, bestLine: [] }] };

beforeEach(() => {
  vi.resetAllMocks();
  queryClient.clear();
  setActivePinia(createPinia());
  saveGameAnalysis.mockResolvedValue(undefined);
});

describe("useGameAnalysisJob", () => {
  it("saves the result and hands it to the page", async () => {
    const store = useGameAnalysisJob();
    analyzeGame.mockImplementation(async (_game, { onProgress }) => {
      expect(store.job).toEqual({ ...reference, positions: [undefined] });
      onProgress(analysis.positions);
      expect(store.job?.positions).toEqual(analysis.positions);
      return analysis;
    });

    await store.start(reference, game);
    expect(saveGameAnalysis).toHaveBeenCalledWith(reference, analysis);
    expect(queryClient.getQueryData(getGameAnalysisQueryKey(reference))).toEqual(analysis);
    expect(store.job).toBeUndefined();
  });

  it("saves nothing and reports no failure when cancelled", async () => {
    const store = useGameAnalysisJob();
    analyzeGame.mockImplementation(
      (_game, { signal }) =>
        new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("cancelled"))))
    );

    const run = store.start(reference, game);
    store.cancel();
    await run;
    expect(saveGameAnalysis).not.toHaveBeenCalled();
    expect(store.failure).toBeUndefined();
    expect(store.job).toBeUndefined();
  });

  it("tells a broken engine from a failed save, until the next start", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const store = useGameAnalysisJob();
    analyzeGame.mockRejectedValueOnce(new Error("quit"));
    await store.start(reference, game);
    expect(store.failure).toEqual({ ...reference, message: "Stockfish quit unexpectedly." });

    analyzeGame.mockResolvedValue(analysis);
    saveGameAnalysis.mockRejectedValueOnce(new Error("disk full"));
    await store.start(reference, game);
    expect(store.failure?.message).toBe("The result couldn’t be saved.");

    await store.start(reference, game);
    expect(store.failure).toBeUndefined();
  });

  it("refuses a second game while one is running", async () => {
    const store = useGameAnalysisJob();
    analyzeGame.mockReturnValue(new Promise(() => {}));
    void store.start(reference, game);
    await expect(store.start({ ...reference, gameId: "other" }, game)).rejects.toThrow("still being analyzed");
    expect(store.job?.gameId).toBe(reference.gameId);
  });
});
