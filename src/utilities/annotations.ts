import type { ChessMove } from "@composables/useGameTree";
import type { DrawShape } from "@lichess-org/chessground/draw";
import type { Key } from "@lichess-org/chessground/types";
import { type CommentSegment, parseComment } from "@utilities/comment";
import { getMoveQuality } from "@utilities/move";
import { parseComment as parseShapes } from "chessops/pgn";
import { makeSquare } from "chessops/util";

export interface PositionAnnotations {
  comment?: CommentSegment[];
  // arrows and highlighted squares
  shapes?: DrawShape[];
}

// PGN has no syntax of its own for shapes, so they are written into comments: {[%cal Ge2e4] text}
export function parseAnnotations(comments: string[] | undefined): PositionAnnotations {
  if (!comments?.length) return {};

  const text = comments.join(" ");
  const { shapes } = parseShapes(text);
  const comment = parseComment(text);
  return {
    comment: comment.length ? comment : undefined,
    shapes: shapes.length
      ? shapes.map(({ color, from, to }) => ({
          orig: makeSquare(from),
          dest: from === to ? undefined : makeSquare(to),
          brush: color,
        }))
      : undefined,
  };
}

// Chessground draws a label without a brush as a badge in the corner of the square
export function getMoveBadge(move: ChessMove | undefined): DrawShape | undefined {
  const quality = getMoveQuality(move?.annotations);
  // a null move keeps the squares of the move before it
  if (!move || !quality || move.san === "--") return undefined;

  return { orig: getLandingSquare(move), label: { text: quality.symbol, fill: quality.badgeColor } };
}

// PGN castling moves have the rook's square as destination
function getLandingSquare({ san, destination }: ChessMove) {
  if (san.startsWith("O-O-O")) return `c${destination[1]}` as Key;
  if (san.startsWith("O-O")) return `g${destination[1]}` as Key;
  return destination;
}
