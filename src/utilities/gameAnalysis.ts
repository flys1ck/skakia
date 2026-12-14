import type { ChessMove } from "@composables/useGameTree";
import { type LineMove, getLineMoves } from "@utilities/moves";
import type { GameColor } from "@utilities/normalizer";
import type { Score } from "@utilities/score";
import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import type { UciMove } from "uci-parser-ts";

export interface AnalyzedPosition {
  score: Score;
  // undefined when the game is over, as there was nothing to search
  depth?: number;
  // empty when the game is over
  bestLine: UciMove[];
}

export interface GameAnalysis {
  engine: string;
  // starts with the position before the first move
  positions: AnalyzedPosition[];
}

export interface GamePosition {
  fen: string;
  ply: number;
  move?: Pick<ChessMove, "san">;
}

export type MoveJudgment = "inaccuracy" | "mistake" | "blunder";

export interface ReviewedMove {
  // of the position the move leads to
  index: number;
  color: GameColor;
  judgment?: MoveJudgment;
  // what the engine would have played instead of a mistake or blunder
  betterLine: LineMove[];
}

export const JUDGMENTS: Record<MoveJudgment, { nag: number; plural: string }> = {
  inaccuracy: { nag: 6, plural: "inaccuracies" },
  mistake: { nag: 2, plural: "mistakes" },
  blunder: { nag: 4, plural: "blunders" },
};

export const MAX_LINE_MOVES = 8;
const SCORE_LIMIT = 1000;

/**
 * Score of a position without legal moves or mating material. The engine has nothing to search there.
 */
export function getFinishedScore(fen: string): Score | undefined {
  const outcome = Chess.fromSetup(parseFen(fen).unwrap()).unwrap().outcome();
  if (!outcome) return undefined;
  return outcome.winner ? { winner: outcome.winner } : { centipawns: 0 };
}

/**
 * White's winning chances, using the curve Lichess fitted to its games.
 */
export function getWinPercent(score: Score) {
  let centipawns: number;
  if ("winner" in score) centipawns = score.winner === "white" ? SCORE_LIMIT : -SCORE_LIMIT;
  else if ("mate" in score) centipawns = Math.sign(score.mate) * SCORE_LIMIT;
  else centipawns = Math.max(-SCORE_LIMIT, Math.min(SCORE_LIMIT, score.centipawns));
  return 100 / (1 + Math.exp(-0.00368208 * centipawns));
}

function judge(lostWinPercent: number): MoveJudgment | undefined {
  if (lostWinPercent >= 15) return "blunder";
  if (lostWinPercent >= 10) return "mistake";
  if (lostWinPercent >= 5) return "inaccuracy";
  return undefined;
}

/**
 * Judges every move whose positions before and after it are already analyzed.
 */
export function reviewMoves(game: GamePosition[], positions: (AnalyzedPosition | undefined)[]): ReviewedMove[] {
  return game.flatMap(({ ply, move }, index): ReviewedMove[] => {
    const before = positions[index - 1];
    const after = positions[index];
    if (!before || !after || !move) return [];

    const color: GameColor = ply % 2 === 1 ? "white" : "black";
    const gain = getWinPercent(after.score) - getWinPercent(before.score);
    const judgment = judge(color === "white" ? -gain : gain);
    if (!judgment) return [{ index, color, betterLine: [] }];

    const line = getLineMoves(before.bestLine.slice(0, MAX_LINE_MOVES), game[index - 1].fen);
    // The search after the move saw further than the one before it. There is nothing better to suggest then.
    if (line[0] && stripSuffix(line[0].san) === stripSuffix(move.san)) return [{ index, color, betterLine: [] }];
    return [{ index, color, judgment, betterLine: judgment === "inaccuracy" ? [] : line }];
  });
}

/**
 * Accuracy per player as Lichess calculates it: the mean of a volatility-weighted and a harmonic mean of the accuracy
 * of each move. Undefined for a player without moves.
 */
export function getAccuracies(game: GamePosition[], positions: AnalyzedPosition[]): Partial<Record<GameColor, number>> {
  const winPercents = positions.map(({ score }) => getWinPercent(score));
  const windowSize = Math.min(Math.max(Math.floor((positions.length - 1) / 10), 2), 8);
  const accuracies: Record<GameColor, { accuracy: number; weight: number }[]> = { white: [], black: [] };

  for (let index = 1; index < winPercents.length; index++) {
    const color = game[index].ply % 2 === 1 ? "white" : "black";
    const gain = winPercents[index] - winPercents[index - 1];
    // The first moves share the first full window
    const start = Math.max(index + 1 - windowSize, 0);
    const volatility = getStandardDeviation(winPercents.slice(start, start + windowSize));
    accuracies[color].push({
      accuracy: getMoveAccuracy(color === "white" ? -gain : gain),
      weight: Math.min(Math.max(volatility, 0.5), 12),
    });
  }

  return {
    white: accuracies.white.length ? combineAccuracies(accuracies.white) : undefined,
    black: accuracies.black.length ? combineAccuracies(accuracies.black) : undefined,
  };
}

function getMoveAccuracy(lostWinPercent: number) {
  if (lostWinPercent <= 0) return 100;
  const accuracy = 103.1668100711649 * Math.exp(-0.04354415386753951 * lostWinPercent) - 3.166924740191411;
  // Lichess adds one point because the engine isn't certain either
  return Math.min(Math.max(accuracy + 1, 0), 100);
}

function combineAccuracies(moves: { accuracy: number; weight: number }[]) {
  const totalWeight = moves.reduce((sum, { weight }) => sum + weight, 0);
  const weightedMean = moves.reduce((sum, { accuracy, weight }) => sum + accuracy * weight, 0) / totalWeight;
  const harmonicMean = moves.length / moves.reduce((sum, { accuracy }) => sum + 1 / Math.max(accuracy, 1), 0);
  return (weightedMean + harmonicMean) / 2;
}

function getStandardDeviation(values: number[]) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
}

// PGN sources disagree on check marks, and some put annotations into the move itself
function stripSuffix(san: string) {
  return san.replace(/[+#!?]+$/, "");
}
