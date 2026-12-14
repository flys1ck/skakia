import type { Stockfish, startStockfish as StartStockfish } from "@services/stockfish";
import { INITIAL_FEN } from "chessops/fen";
import { tryParseOne } from "uci-parser-ts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type EffectScope, effectScope, ref } from "vue";
import { useEvaluation } from "./useEvaluation";

const { startStockfish } = vi.hoisted(() => ({ startStockfish: vi.fn<typeof StartStockfish>() }));
vi.mock("@services/stockfish", () => ({ startStockfish }));

const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const flush = () => new Promise((resolve) => setTimeout(resolve));

const engine = {
  name: "Stockfish 19",
  prepareSearch: vi.fn<Stockfish["prepareSearch"]>(),
  search: vi.fn<Stockfish["search"]>(),
  kill: vi.fn<Stockfish["kill"]>(),
};
let say: (line: string) => void;
let scope: EffectScope;

function setup() {
  const fen = ref(INITIAL_FEN);
  const position = ref(`fen ${INITIAL_FEN}`);
  const lines = ref(1);
  const isPaused = ref(false);
  scope = effectScope();
  const evaluation = scope.run(() => useEvaluation({ fen, position, lines, isPaused }))!;
  return { fen, position, lines, isPaused, ...evaluation };
}

beforeEach(() => {
  vi.resetAllMocks();
  engine.prepareSearch.mockResolvedValue(undefined);
  engine.search.mockResolvedValue(undefined);
  engine.kill.mockResolvedValue(undefined);
  startStockfish.mockImplementation(async (onCommand) => {
    say = (line) => {
      const command = tryParseOne(line);
      if (command) onCommand(command);
    };
    return engine;
  });
});

describe("useEvaluation", () => {
  it("runs the engine only while the evaluation is on", async () => {
    const { isEvaluationEnabled } = setup();
    await flush();
    expect(startStockfish).not.toHaveBeenCalled();

    isEvaluationEnabled.value = true;
    await flush();
    expect(engine.prepareSearch).toHaveBeenCalledWith(`fen ${INITIAL_FEN}`, 1);
    expect(engine.search).toHaveBeenCalledTimes(1);

    isEvaluationEnabled.value = false;
    await flush();
    expect(engine.kill).toHaveBeenCalledTimes(1);
  });

  it("stops while paused and continues afterwards", async () => {
    const { isPaused, isEvaluationEnabled, isRunning } = setup();
    isEvaluationEnabled.value = true;
    await flush();

    isPaused.value = true;
    await flush();
    expect(engine.kill).toHaveBeenCalledTimes(1);
    expect(isRunning.value).toBe(false);

    isPaused.value = false;
    await flush();
    expect(isRunning.value).toBe(true);
    expect(engine.search).toHaveBeenCalledTimes(2);
  });

  it("kills an engine that is still starting when the panel closes", async () => {
    const { isEvaluationEnabled } = setup();
    let finishStart!: (value: typeof engine) => void;
    startStockfish.mockReturnValue(new Promise((resolve) => (finishStart = resolve)));
    isEvaluationEnabled.value = true;
    await flush();

    scope.stop();
    finishStart(engine);
    await flush();
    expect(engine.kill).toHaveBeenCalledTimes(1);
    expect(engine.search).not.toHaveBeenCalled();
  });

  it("ignores what the engine still reports about the previous position", async () => {
    const { fen, position, isEvaluationEnabled, isEvaluating, multiPvInfo } = setup();
    isEvaluationEnabled.value = true;
    await flush();
    say("info depth 10 seldepth 12 multipv 1 score cp 30 nodes 100 nps 1000 time 5 pv e2e4");
    expect(multiPvInfo.value[0].evaluatedScore).toBe("+0.30");

    let finishPreparing!: () => void;
    engine.prepareSearch.mockReturnValue(new Promise<void>((resolve) => (finishPreparing = resolve)));
    fen.value = AFTER_E4;
    position.value = `fen ${AFTER_E4}`;
    await flush();
    say("info depth 11 seldepth 12 multipv 1 score cp 35 nodes 100 nps 1000 time 5 pv e2e4");
    say("bestmove e2e4");
    expect(multiPvInfo.value[0].evaluatedScore).toBe("+0.30");
    expect(isEvaluating.value).toBe(true);

    finishPreparing();
    await flush();
    say("info depth 1 seldepth 2 multipv 1 score cp -25 nodes 100 nps 1000 time 5 pv e7e5");
    expect(multiPvInfo.value).toHaveLength(1);
    expect(multiPvInfo.value[0]).toMatchObject({ evaluatedScore: "+0.25", principleVariation: ["e7e5"] });
  });

  it("drops the previous lines in a position without moves", async () => {
    const { position, isEvaluationEnabled, isEvaluating, multiPvInfo } = setup();
    isEvaluationEnabled.value = true;
    await flush();
    say("info depth 10 seldepth 12 multipv 1 score cp 30 nodes 100 nps 1000 time 5 pv e2e4");

    position.value = "fen 7k/6Q1/5K2/8/8/8/8/8 b - - 0 1";
    await flush();
    say("info depth 0 score mate 0");
    say("bestmove (none)");
    expect(multiPvInfo.value).toEqual([]);
    expect(isEvaluating.value).toBe(false);
  });

  it("turns itself off when the engine cannot start", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    startStockfish.mockRejectedValue(new Error("missing sidecar"));
    const { isEvaluationEnabled } = setup();
    isEvaluationEnabled.value = true;
    await flush();
    expect(isEvaluationEnabled.value).toBe(false);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });
});
