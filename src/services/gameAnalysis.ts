import { db, execute, selectFirst } from "@services/database";
import { startStockfish } from "@services/stockfish";
import {
  type AnalyzedPosition,
  type GameAnalysis,
  type GamePosition,
  MAX_LINE_MOVES,
  getFinishedScore,
} from "@utilities/gameAnalysis";
import { toWhitesView } from "@utilities/score";
import type { GameReference } from "@utilities/studiedMoves";
import { parseFen } from "chessops/fen";
import { BestMoveCommand, DepthInfoAttr, InfoCommand, PrincipalVariationInfoAttr, ScoreInfoAttr } from "uci-parser-ts";

const NODES_PER_POSITION = 1_000_000;

export interface EnginePosition extends GamePosition {
  /**
   * Argument of the UCI `position` command that leads to `fen`
   */
  enginePosition: string;
}

interface AnalyzeGameOptions {
  onProgress: (positions: (AnalyzedPosition | undefined)[]) => void;
  signal: AbortSignal;
}

/**
 * Evaluates every position of a game. Rejects when the engine quits or `signal` aborts.
 */
export async function analyzeGame(
  game: EnginePosition[],
  { onProgress, signal }: AnalyzeGameOptions
): Promise<GameAnalysis> {
  let turn: "white" | "black" = "white";
  let latest: AnalyzedPosition | undefined;
  let finishSearch: (() => void) | undefined;

  let stop!: (error: Error) => void;
  const stopped = new Promise<never>((_, reject) => (stop = reject));
  // Also rejects when nothing is waiting for it, like on a cancel between two searches
  stopped.catch(() => {});
  signal.addEventListener("abort", () => stop(new Error("The analysis was cancelled")));
  const unlessStopped = <T>(promise: Promise<T>) => Promise.race([promise, stopped]);

  const starting = startStockfish(
    (command) => {
      if (command instanceof BestMoveCommand) finishSearch?.();
      if (!(command instanceof InfoCommand)) return;

      const scoreAttribute = command.attributes.find((attribute) => attribute instanceof ScoreInfoAttr);
      const depthAttribute = command.attributes.find((attribute) => attribute instanceof DepthInfoAttr);
      const lineAttribute = command.attributes.find((attribute) => attribute instanceof PrincipalVariationInfoAttr);
      const score = scoreAttribute && toWhitesView(scoreAttribute, turn);
      if (!score || !lineAttribute) return;
      // Bounds are guesses the engine is about to correct
      if (latest && (scoreAttribute.lowerBound || scoreAttribute.upperBound)) return;
      latest = { score, depth: depthAttribute?.depth, bestLine: lineAttribute.moves.slice(0, MAX_LINE_MOVES) };
    },
    () => stop(new Error("Stockfish quit unexpectedly"))
  );

  try {
    const engine = await unlessStopped(starting);

    const search = async ({ fen, enginePosition }: EnginePosition) => {
      await unlessStopped(engine.prepareSearch(enginePosition, 1));
      turn = parseFen(fen).unwrap().turn;
      latest = undefined;
      const finished = new Promise<void>((resolve) => (finishSearch = resolve));
      await unlessStopped(engine.search({ nodes: NODES_PER_POSITION }));
      await unlessStopped(finished);
      if (!latest) throw new Error(`Stockfish found no move for ${fen}`);
      return latest as AnalyzedPosition;
    };

    const positions: (AnalyzedPosition | undefined)[] = game.map(() => undefined);
    // Backwards, so that the engine already knows what a move leads to when it judges the position before it
    for (let index = game.length - 1; index >= 0; index--) {
      const finishedScore = getFinishedScore(game[index].fen);
      positions[index] = finishedScore ? { score: finishedScore, bestLine: [] } : await search(game[index]);
      onProgress([...positions]);
    }

    return { engine: engine.name, positions: positions as AnalyzedPosition[] };
  } finally {
    starting.then((engine) => engine.kill()).catch(() => {});
  }
}

export async function loadGameAnalysis({ source, gameId }: GameReference): Promise<GameAnalysis | null> {
  const query = db
    .selectFrom("game_analyses")
    .select(["engine", "positions"])
    .where("source", "=", source)
    .where("game_id", "=", gameId)
    .compile();
  const row = await selectFirst(query);
  return row ? { engine: row.engine, positions: JSON.parse(row.positions) as AnalyzedPosition[] } : null;
}

export async function saveGameAnalysis({ source, gameId }: GameReference, { engine, positions }: GameAnalysis) {
  const values = {
    engine,
    nodes_per_position: NODES_PER_POSITION,
    positions: JSON.stringify(positions),
  };
  const query = db
    .insertInto("game_analyses")
    .values({ source, game_id: gameId, ...values })
    .onConflict((conflict) => conflict.columns(["source", "game_id"]).doUpdateSet(values))
    .compile();
  await execute(query);
}

export async function deleteGameAnalyses() {
  await execute(db.deleteFrom("game_analyses").compile());
}
