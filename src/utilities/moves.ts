import type { ChessMove } from "@composables/useGameTree";
import type { Key, Piece } from "@lichess-org/chessground/types";
import type { Rules } from "chessops";
import { Chess } from "chessops/chess";
import { INITIAL_BOARD_FEN, INITIAL_FEN, makeFen, parseFen } from "chessops/fen";
import { makeSanAndPlay, parseSan } from "chessops/san";
import { makeSquare, parseUci } from "chessops/util";
import { setupPosition } from "chessops/variant";
import { UciMove } from "uci-parser-ts";
import { MaybeRef, unref } from "vue";

export interface LineMove {
  uci: UciMove;
  san: string;
  /**
   * Shown before White's moves and before a line's first move, e.g. "12." or "12..."
   */
  moveNumber?: string;
  fen: string;
  lastMove: [Key, Key];
  piece: Piece;
  isCheck: boolean;
}

export function getLineMoves(uciMoves: UciMove[], fen: string): LineMove[] {
  const position = Chess.fromSetup(parseFen(fen).unwrap()).unwrap();
  const lineMoves: LineMove[] = [];
  for (const uci of uciMoves) {
    const move = parseUci(uci);
    if (!move || !("from" in move)) break;
    const numberPrefix = `${position.fullmoves}${position.turn === "white" ? "." : "..."}`;
    const moveNumber = position.turn === "white" || lineMoves.length === 0 ? numberPrefix : undefined;
    const san = makeSanAndPlay(position, move);
    const piece = position.board.get(move.to);
    if (san === "--" || !piece) break;
    lineMoves.push({
      uci,
      san,
      moveNumber,
      fen: makeFen(position.toSetup()),
      lastMove: [makeSquare(move.from) as Key, makeSquare(move.to) as Key],
      piece,
      isCheck: position.isCheck(),
    });
  }
  return lineMoves;
}

export function lineMoveToChessMove({ san, lastMove, piece, isCheck }: LineMove): ChessMove {
  return { source: lastMove[0], destination: lastMove[1], san, isCapture: san.includes("x"), isCheck, piece };
}

/**
 * Generates SAN move string from a given starting fen and list of SAN moves.
 */
export function getMoveStringFromSan(sanMoves: string[], fen?: MaybeRef<string>) {
  if (sanMoves.length === 0) return "";
  const fen_ = unref(fen) ?? INITIAL_BOARD_FEN;
  const parsedFen = parseFen(fen_).unwrap();

  const turn = parsedFen.turn;
  const moveCount = parsedFen.fullmoves;
  const plyCount = parsedFen.halfmoves;
  const moveString = sanMoves
    .reduce((acc, sanMove, i) => {
      const currentPly = plyCount + i;
      const currentMove = Math.floor(currentPly / 2) + 1;
      return currentPly % 2 === 0 ? `${acc} ${currentMove}.${sanMove}` : `${acc} ${sanMove}`;
    }, "")
    .trim();

  return turn === "white" ? moveString : `${moveCount}... ${moveString}`;
}

export interface FinalPosition {
  fen: string;
  lastMove?: [Key, Key];
}

/**
 * Plays SAN moves from a starting fen and returns the position they reach. Stops at the first move that does not parse.
 */
export function getFinalPosition(sanMoves: string[], fen = INITIAL_FEN, rules: Rules = "chess"): FinalPosition {
  const position = setupPosition(rules, parseFen(fen).unwrap()).unwrap();
  let lastMove: FinalPosition["lastMove"];
  for (const san of sanMoves) {
    const move = parseSan(position, san);
    if (!move) break;
    position.play(move);
    lastMove = "from" in move ? [makeSquare(move.from), makeSquare(move.to)] : undefined;
  }

  return { fen: makeFen(position.toSetup()), lastMove };
}
