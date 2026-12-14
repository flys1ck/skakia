import type { ChessMove } from "@composables/useGameTree";
import { Key, Piece, Role } from "@lichess-org/chessground/types";
import { Chess } from "chessops/chess";
import { chessgroundDests } from "chessops/compat";
import { parseFen } from "chessops/fen";
import type { NormalMove } from "chessops/types";
import { makeSquare } from "chessops/util";

export function isPromotion(destination: Key, pieceOnDestination: Role | undefined) {
  return pieceOnDestination === "pawn" && (destination[1] === "1" || destination[1] === "8");
}

export function getPossibleMoves(fen: string) {
  const setup = parseFen(fen).unwrap();
  const position = Chess.fromSetup(setup).unwrap();

  return chessgroundDests(position);
}

export function toChessMove(move: NormalMove, san: string, piece: Piece, annotations?: number[]): ChessMove {
  return {
    source: makeSquare(move.from),
    destination: makeSquare(move.to),
    san,
    isCapture: san.includes("x"),
    isCheck: /[+#]/.test(san),
    piece: { ...piece, promoted: !!move.promotion },
    annotations,
  };
}

export function getPositionKey(fen: string) {
  const fields = fen.trim().split(/\s+/);
  if (fields.length !== 6) throw new Error("Expected a complete FEN");

  return fields.slice(0, 4).join(" ");
}

const NAG_SYMBOLS: Record<number, string> = {
  1: "!",
  2: "?",
  3: "‼",
  4: "⁇",
  5: "⁉",
  6: "⁈",
  7: "□",
  8: "□",
  10: "=",
  11: "=",
  12: "=",
  13: "∞",
  14: "⩲",
  15: "⩱",
  16: "±",
  17: "∓",
  18: "+-",
  19: "-+",
  20: "+-",
  21: "-+",
  22: "⨀",
  23: "⨀",
  26: "○",
  27: "○",
  32: "⟳",
  33: "⟳",
  36: "↑",
  37: "↑",
  40: "→",
  41: "→",
  44: "=∞",
  45: "=∞",
  132: "⇆",
  133: "⇆",
  138: "⊕",
  139: "⊕",
  140: "∆",
  141: "∇",
  142: "⌓",
  146: "N",
  220: "D",
  221: "D",
};
const LAST_MOVE_QUALITY_NAG = 9;

// Symbols for the position are set apart, as "Nf3N" or "Qh5++-" would read as part of the move
export function formatAnnotations(nags: number[] | undefined) {
  return (nags ?? [])
    .filter((nag) => nag in NAG_SYMBOLS)
    .sort((a, b) => a - b)
    .map((nag) => (nag > LAST_MOVE_QUALITY_NAG ? ` ${NAG_SYMBOLS[nag]}` : NAG_SYMBOLS[nag]))
    .join("");
}

export interface MoveQuality {
  symbol: string;
  textClass: string;
  badgeColor: string;
}

const MOVE_QUALITIES: Record<number, MoveQuality> = {
  1: { symbol: "!", textClass: "text-move-good", badgeColor: "var(--move-good)" },
  2: { symbol: "?", textClass: "text-move-mistake", badgeColor: "var(--move-mistake)" },
  3: { symbol: "!!", textClass: "text-move-brilliant", badgeColor: "var(--move-brilliant)" },
  4: { symbol: "??", textClass: "text-move-blunder", badgeColor: "var(--move-blunder)" },
  5: { symbol: "!?", textClass: "text-move-interesting", badgeColor: "var(--move-interesting)" },
  6: { symbol: "?!", textClass: "text-move-dubious", badgeColor: "var(--move-dubious)" },
};

export function getMoveQuality(nags: number[] | undefined): MoveQuality | undefined {
  const nag = nags?.find((candidate) => candidate in MOVE_QUALITIES);
  return nag === undefined ? undefined : MOVE_QUALITIES[nag];
}
