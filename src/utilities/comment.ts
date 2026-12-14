import type { PositionNode } from "@composables/useGameTree";

export interface CommentMove {
  type: "move";
  text: string;
  // undefined for squares and moves in prose like "Bc8-f5", which are never part of a sideline
  san?: string;
  // half moves played before this one, if the comment numbers the move
  plyBefore?: number;
  annotations?: number[];
  // where the move leads, if it could be replayed
  position?: PositionNode;
}

// "fen" is the starting position of the moves after it and has no text of its own
export type CommentSegment = { type: "text"; text: string } | { type: "fen"; fen: string } | CommentMove;

const FEN = /@@StartFEN@@([^@]+)@@EndFEN@@/;
// The leading group stands in for a lookbehind, which the oldest supported WebKit (Safari 15) cannot parse.
const BOUNDARY = /(^|[^A-Za-z0-9$])/;
const MOVE_NUMBER = /(?:(\d{1,3})\s?(\.{2,3}|…|\.)\s*|\.{2,3}|…)?/;
// "+-" is an evaluation, not a check
const SAN = /((?:[KQBNRP]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[NBRQK])?|[0O]-[0O](?:-[0O])?)(?:[+#](?!-))?)(?![A-Za-z0-9])/;
const TOKEN = new RegExp(`${FEN.source}|${BOUNDARY.source}(${MOVE_NUMBER.source}${SAN.source})`, "g");

// Courses write these as "Nxg6!", "Nxg6 !" or "Nxg6 $1"
const MOVE_MARKS = /^(?:\s*([!?]{1,2})(?![!?]))?((?:\s*\$\d+)*)/;
const MARK_NAGS: Record<string, number> = { "!": 1, "?": 2, "!!": 3, "??": 4, "!?": 5, "?!": 6 };

export function parseComment(comment: string): CommentSegment[] {
  const text = comment
    // strip html tags including content assuming any html is malicious
    .replace(/<([^</> ]+)[^<>]*?>[^<>]*?<\/\1>/g, "")
    // strip custom pgn comments
    .replace(/\[[^\]]+?\]/g, "")
    .replaceAll("@@StartBracket@@", "(")
    .replaceAll("@@EndBracket@@", ")")
    .trim();

  const segments: CommentSegment[] = [];
  const addText = (value: string) => {
    const last = segments.at(-1);
    if (last?.type === "text") last.text += value;
    else if (value) segments.push({ type: "text", text: value });
  };

  let end = 0;
  for (const match of text.matchAll(TOKEN)) {
    const [token, fen, boundary = "", move, moveNumber, dots, san] = match;
    // the boundary can be the mark of the move before, which is already part of that move
    addText(text.slice(end, match.index + boundary.length));
    end = match.index + token.length;
    if (fen) {
      segments.push({ type: "fen", fen: fen.trim() });
      continue;
    }

    const [marks, mark, nags] = text.slice(end).match(MOVE_MARKS)!;
    const annotations = [...(mark ? [MARK_NAGS[mark]] : []), ...[...nags.matchAll(/\d+/g)].map(Number)];
    const isHyphenated = boundary === "-" || /^-[KQBNRPa-h]/.test(text.slice(end));
    segments.push({
      type: "move",
      text: move,
      san: isHyphenated ? undefined : san.replaceAll("0", "O"),
      plyBefore: moveNumber ? (Number(moveNumber) - 1) * 2 + (dots === "." ? 0 : 1) : undefined,
      annotations: annotations.length ? [...new Set(annotations)] : undefined,
    });
    end += marks.length;
  }
  addText(text.slice(end));

  return segments.some((segment) => segment.type !== "fen") ? segments : [];
}
