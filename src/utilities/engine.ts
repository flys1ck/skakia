import type { PositionNode } from "@composables/useGameTree";

// Leaves two cores for the app itself. Past eight threads the heat and battery use outweigh the stronger search.
export function getEngineThreads(logicalCores: number) {
  return Math.min(Math.max(logicalCores - 2, 1), 8);
}

/**
 * Describes a position for the UCI `position` command. Includes the moves since the last irreversible one, because the
 * engine cannot see repetitions from a FEN alone.
 */
export function getEnginePosition(node: PositionNode) {
  const moves: string[] = [];
  let start = node;
  while (start.previousPosition && start.move && isReversible(start.move.san)) {
    moves.unshift(`${start.move.source}${start.move.destination}`);
    start = start.previousPosition;
  }
  return moves.length > 0 ? `fen ${start.fen} moves ${moves.join(" ")}` : `fen ${start.fen}`;
}

// Pawn moves, captures, castling and null moves ("--") all fail this
function isReversible(san: string) {
  return /^[KQRBN][^x]*$/.test(san);
}
