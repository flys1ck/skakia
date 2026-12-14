import type { Stockfish, startStockfish as StartStockfish } from "@services/stockfish";
import type { AnalyzedPosition } from "@utilities/gameAnalysis";
import { INITIAL_FEN } from "chessops/fen";
import { tryParseOne } from "uci-parser-ts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeGame } from "./gameAnalysis";

const { startStockfish } = vi.hoisted(() => ({ startStockfish: vi.fn<typeof StartStockfish>() }));
vi.mock("@services/stockfish", () => ({ startStockfish }));
vi.mock("@services/database", () => ({}));

const CHECKMATE = "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3";
const game = [
  { fen: INITIAL_FEN, ply: 0 },
  { fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", ply: 1, move: { san: "e4" } },
  { fen: CHECKMATE, ply: 4, move: { san: "Qh4#" } },
].map((position) => ({ ...position, enginePosition: `fen ${position.fen}` }));

const flush = () => new Promise((resolve) => setTimeout(resolve));
const engine = {
  name: "Stockfish 19",
  prepareSearch: vi.fn<Stockfish["prepareSearch"]>(),
  search: vi.fn<Stockfish["search"]>(),
  kill: vi.fn<Stockfish["kill"]>(),
};
let say: (...lines: string[]) => void;
let quit: () => void;

beforeEach(() => {
  vi.resetAllMocks();
  engine.prepareSearch.mockResolvedValue(undefined);
  engine.search.mockResolvedValue(undefined);
  engine.kill.mockResolvedValue(undefined);
  startStockfish.mockImplementation(async (onCommand, onExit) => {
    say = (...lines) => lines.forEach((line) => onCommand(tryParseOne(line)!));
    quit = onExit!;
    return engine;
  });
});

function start(signal = new AbortController().signal) {
  const onProgress = vi.fn<(positions: (AnalyzedPosition | undefined)[]) => void>();
  const result = analyzeGame(game, { onProgress, signal });
  // Handled here already, as it can reject before the test gets to it
  const failure = result.then(
    () => undefined,
    (error: Error) => error.message
  );
  return { onProgress, result, failure };
}

describe("analyzeGame", () => {
  it("searches backwards, scores for White and skips the finished position", async () => {
    const { onProgress, result } = start();
    await flush();
    expect(engine.prepareSearch).toHaveBeenCalledWith(game[1].enginePosition, 1);
    expect(onProgress).toHaveBeenLastCalledWith([undefined, undefined, { score: { winner: "black" }, bestLine: [] }]);

    say(
      "info depth 9 seldepth 12 multipv 1 score cp -30 nodes 100 nps 1000 time 5 pv c7c5 g1f3",
      "info depth 10 seldepth 12 multipv 1 score cp -80 lowerbound nodes 100 nps 1000 time 5 pv e7e5",
      "bestmove c7c5 ponder g1f3"
    );
    await flush();
    say("info depth 11 seldepth 12 multipv 1 score cp 25 nodes 100 nps 1000 time 5 pv e2e4", "bestmove e2e4");

    expect(await result).toEqual({
      engine: "Stockfish 19",
      positions: [
        { score: { centipawns: 25 }, depth: 11, bestLine: ["e2e4"] },
        { score: { centipawns: 30 }, depth: 9, bestLine: ["c7c5", "g1f3"] },
        { score: { winner: "black" }, bestLine: [] },
      ],
    });
    expect(engine.search).toHaveBeenCalledTimes(2);
    await flush();
    expect(engine.kill).toHaveBeenCalledTimes(1);
  });

  it("stops the engine when cancelled", async () => {
    const controller = new AbortController();
    const { failure } = start(controller.signal);
    await flush();
    controller.abort();
    expect(await failure).toContain("cancelled");
    await flush();
    expect(engine.kill).toHaveBeenCalledTimes(1);
  });

  it("stops an engine that finishes starting after the cancel", async () => {
    let finishStart!: (value: typeof engine) => void;
    startStockfish.mockReturnValue(new Promise((resolve) => (finishStart = resolve)));
    const controller = new AbortController();
    const { failure } = start(controller.signal);
    controller.abort();
    expect(await failure).toContain("cancelled");

    finishStart(engine);
    await flush();
    expect(engine.kill).toHaveBeenCalledTimes(1);
    expect(engine.prepareSearch).not.toHaveBeenCalled();
  });

  it("fails when the engine quits during a search", async () => {
    const { failure } = start();
    await flush();
    quit();
    expect(await failure).toContain("quit unexpectedly");
  });
});
