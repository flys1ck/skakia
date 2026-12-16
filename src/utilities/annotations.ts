import type { DrawShape } from "@lichess-org/chessground/draw";
import type { Key } from "@lichess-org/chessground/types";
import { parseComment } from "@utilities/comment";
import type { ChessMove, PositionAnnotations } from "@utilities/gameTree";
import { getMoveQuality } from "@utilities/move";
import { parseComment as parseShapes } from "chessops/pgn";
import { makeSquare } from "chessops/util";

// PGN has no syntax of its own for shapes, so they are written into comments: {[%cal Ge2e4] text}
export function parseAnnotations(comments: string[] | undefined): PositionAnnotations {
  if (!comments?.length) return {};

  const text = normalizeShapes(comments.join(" "));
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

const SHAPE_TAG = /\[%(cal|csl)\s+([^\]]*)\]/gi;
const SHAPE = /^([RGYB])([a-h][1-8](?:[a-h][1-8])?)$/i;
// Scid: [%draw arrow,e2,e4,green] and [%draw full,e4,red]
const SCID_TAG = /\[%draw\s+([^\]]*)\]/gi;
const SCID_SQUARE_MARKS = ["full", "square", "circle", "disk"];
const SCID_COLORS: Record<string, string> = { red: "R", green: "G", yellow: "Y", orange: "Y", blue: "B" };
const SQUARE = /^[a-h][1-8]$/i;

// chessops reads only "[%cal Ge2e4,Gd2d4]" and drops a whole tag that other tools write differently
function normalizeShapes(text: string) {
  return text
    .replace(SCID_TAG, (tag, body: string) => {
      const [type, ...rest] = body.split(",").map((part) => part.trim().toLowerCase());
      const isArrow = type === "arrow";
      if (!isArrow && !SCID_SQUARE_MARKS.includes(type)) return tag;

      const squares = rest.slice(0, isArrow ? 2 : 1);
      if (!squares.every((square) => SQUARE.test(square))) return tag;
      const color = SCID_COLORS[rest[squares.length]] ?? "G";
      return `[%${isArrow ? "cal" : "csl"} ${color}${squares.join("")}]`;
    })
    .replace(SHAPE_TAG, (tag, name: string, body: string) => {
      const shapes = body
        .split(",")
        .map((part) => part.trim().match(SHAPE))
        .flatMap((match) => (match ? [match[1].toUpperCase() + match[2].toLowerCase()] : []));
      return shapes.length ? `[%${name.toLowerCase()} ${shapes.join(",")}]` : tag;
    });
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
