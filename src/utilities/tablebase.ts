import type { TablebaseJson, TablebaseMove } from "@flys1ck/lichess-client";
import { parseFen } from "chessops/fen";

export type TablebaseCategory = TablebaseJson["category"];

export interface TablebaseMoveGroup {
  heading: string;
  moves: TablebaseMove[];
}

export const TABLEBASE_PIECE_LIMIT = 8;

// A move's category describes the opponent, who is to move after it
const MOVE_GROUP_HEADINGS: Record<TablebaseCategory, string> = {
  loss: "Winning",
  "syzygy-loss": "Winning, unless the 50-move rule applies",
  "maybe-loss": "Winning, unless the 50-move rule applies",
  "blessed-loss": "Winning, but drawn by the 50-move rule",
  draw: "Drawn",
  "cursed-win": "Losing, but drawn by the 50-move rule",
  "maybe-win": "Losing, unless the 50-move rule applies",
  "syzygy-win": "Losing, unless the 50-move rule applies",
  win: "Losing",
  unknown: "Unknown",
};

export function countPieces(fen: string) {
  return parseFen(fen).unwrap().board.occupied.size();
}

export function getTablebaseVerdict(
  result: Pick<TablebaseJson, "category" | "checkmate" | "stalemate">,
  turn: "white" | "black"
) {
  const player = turn === "white" ? "White" : "Black";
  const opponent = turn === "white" ? "Black" : "White";
  if (result.checkmate) return `Checkmate, ${opponent} wins`;
  if (result.stalemate) return "Stalemate";

  switch (result.category) {
    case "win":
      return `${player} wins`;
    case "loss":
      return `${opponent} wins`;
    case "syzygy-win":
    case "maybe-win":
      return `${player} wins or 50-move draw`;
    case "syzygy-loss":
    case "maybe-loss":
      return `${opponent} wins or 50-move draw`;
    case "cursed-win":
    case "blessed-loss":
      return "Draw by 50-move rule";
    case "draw":
      return "Draw";
    case "unknown":
      return "Unknown";
  }
}

export function groupTablebaseMoves(moves: TablebaseMove[]): TablebaseMoveGroup[] {
  const groups = new Map<string, TablebaseMoveGroup>();
  for (const move of moves) {
    const heading = MOVE_GROUP_HEADINGS[move.category];
    const group = groups.get(heading) ?? { heading, moves: [] };
    group.moves.push(move);
    groups.set(heading, group);
  }
  return [...groups.values()];
}

/**
 * Counts the mate from the current position, so the listed move itself is the first one.
 */
export function getMateText({ category, checkmate, dtm }: TablebaseMove) {
  if (checkmate) return "Checkmate";
  if (!dtm) return undefined;
  const plies = Math.abs(dtm);
  // The mate distance ignores the 50-move rule, so it only means something when the result is decisive
  if (category === "loss" || category === "syzygy-loss") return `Mate in ${Math.floor(plies / 2) + 1}`;
  if (category === "win" || category === "syzygy-win") return `Mated in ${Math.ceil(plies / 2)}`;
  return undefined;
}

export function getProgressText({ san, zeroing, stalemate, insufficient_material, checkmate, dtz }: TablebaseMove) {
  if (checkmate) return undefined;
  if (stalemate) return "Stalemate";
  if (insufficient_material) return "Insufficient material";
  if (zeroing) return san.includes("x") ? "Capture" : "Pawn move";
  return dtz ? `DTZ ${Math.abs(dtz)}` : undefined;
}
