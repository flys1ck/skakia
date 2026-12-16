import type { CommentMove, CommentSegment, PositionNode } from "@utilities/gameTree";
import { toChessMove } from "@utilities/move";
import { Chess } from "chessops/chess";
import { makeFen, parseFen } from "chessops/fen";
import { makeSanAndPlay, parseSan } from "chessops/san";
import type { NormalMove } from "chessops/types";

const MAX_LOOKAHEAD = 8;

/**
 * Courses often write sidelines as plain text: "Better is 6...Nf6 7.O-O Nbd7". This replays such moves and sets the
 * `position` of each one that can be placed. `anchor` is the position the comment belongs to.
 *
 * The positions are linked to the ones they follow, but not added to the game tree, as the comment already shows them.
 * A move that continues from `anchor` into the tree is that tree position. Every other move gets a position of its own,
 * also when the comment repeats a move or a line: "1.e4 c6 2.Nf3 or 1.e4 c6 2.Nc3" are two lines, and the main line's
 * 1...c6 is a third, so only the move that was clicked is highlighted and the next move follows the line it is in.
 */
export function linkCommentMoves(segments: CommentSegment[], anchor: PositionNode): CommentSegment[] {
  const boards = new Map<string, Chess | undefined>();
  // every position reached by a move of this comment
  const reached: PositionNode[] = [];
  let current: PositionNode | undefined;
  // the line the comment was in before `current`, for a remark like "13...e5, our reply to 12.b4. Now 13...Rf4"
  let previousLine: PositionNode | undefined;
  // a position given as FEN, and the positions reached before it
  let fen: { position: PositionNode; earlier: PositionNode[] } | undefined;
  const bracketStack: { current: typeof current; fen: typeof fen }[] = [];

  const path: PositionNode[] = [];
  for (let node: PositionNode | undefined = anchor; node; node = node.previousPosition) path.push(node);

  function boardOf(node: PositionNode) {
    if (!boards.has(node.id)) boards.set(node.id, readBoard(node.fen));
    return boards.get(node.id);
  }

  // a tree position at or after `anchor`, whose follow-ups in the tree continue the comment's own position
  function continuesFromAnchor(node: PositionNode) {
    if (node.isInComment) return false;
    for (let ancestor: PositionNode | undefined = node; ancestor; ancestor = ancestor.previousPosition)
      if (ancestor.id === anchor.id) return true;
    return false;
  }

  const followUps = (node: PositionNode) => reached.filter((candidate) => candidate.previousPosition?.id === node.id);

  function play(parent: PositionNode, san: string, annotations?: number[]): PositionNode | undefined {
    const board = boardOf(parent)?.clone();
    const move = board && (parseSan(board, san) as NormalMove | undefined);
    if (!move) return undefined;

    const piece = { role: board.board.getRole(move.from)!, color: board.turn };
    const canonicalSan = makeSanAndPlay(board, move);
    const fen = makeFen(board.toSetup());
    if (continuesFromAnchor(parent)) {
      const known = [parent.nextPosition, ...parent.variations].find((node) => node?.fen === fen);
      if (known) return known;
    }
    // "5...c5! 6.Be3 or 5...c5 6.O-O": the repeated move keeps its annotations
    annotations ??= followUps(parent).find((node) => node.fen === fen)?.move?.annotations;

    const node: PositionNode = {
      id: crypto.randomUUID(),
      fen,
      ply: parent.ply + 1,
      move: toChessMove(move, canonicalSan, piece, annotations),
      previousPosition: parent,
      variations: [],
      isInComment: true,
    };
    if (parent.isInComment) {
      if (parent.nextPosition) parent.variations.push(node);
      else parent.nextPosition = node;
    }
    return node;
  }

  // How far the text continues legally from a position. An illegal move counts against it, a change of topic does not.
  function countLegalMoves(node: PositionNode, start: number) {
    let board = boardOf(node);
    let count = 0;
    let isAdjacent = true;
    for (const segment of segments.slice(start)) {
      if (segment.type === "fen" || !board || count === MAX_LOOKAHEAD) break;
      if (segment.type === "text") {
        if (/[()]/.test(segment.text)) break;
        isAdjacent &&= isGap(segment.text);
        continue;
      }
      if (segment.plyBefore === undefined ? !isAdjacent : segment.plyBefore !== plyOf(board)) break;
      const move = segment.san && parseSan(board, segment.san);
      if (!move) return count - 0.5;
      board = board.clone();
      board.play(move);
      count++;
      isAdjacent = true;
    }
    return count;
  }

  function findParent(plyBefore: number, san: string, index: number, isAdjacent: boolean): PositionNode | undefined {
    const ancestors: PositionNode[] = [];
    for (const last of [current, previousLine])
      for (let node = last; node?.isInComment; node = node.previousPosition) ancestors.push(node);
    const inComment = [...new Set([...ancestors, ...[...reached].reverse()])];
    const outside = fen ? [fen.position, ...path] : path;
    // An alternative to the commented move usually follows the position before it, not a move the comment only
    // mentioned: "… as in 16.c4, White would have Nd3+ here. 16...Nxh5" in a comment on 16...Qb5.
    const isAlternative = path.some((node) => node.id === anchor.previousPosition?.id && node.ply === plyBefore);

    const candidates = [...inComment, ...outside]
      .filter((node) => node.ply === plyBefore)
      .map((node) => ({
        node,
        legalMoves: countLegalMoves(node, index),
        isBeforeFen: !!fen && node !== fen.position && (fen.earlier.includes(node) || !inComment.includes(node)),
        isRepeated: followUps(node).some((followUp) => followUp.move?.san.replace(/[+#]$/, "") === san),
        // "6...Be7 (6...Nf6 7.O-O Nbd7) 7.O-O" without the brackets: the move that is still unanswered comes first
        isAnswered: !inComment.includes(node) || followUps(node).length > 0,
      }))
      .map((candidate) => ({
        ...candidate,
        isMention: isAlternative && !candidate.isAnswered && !(candidate.node === current && isAdjacent),
      }))
      .filter(({ legalMoves }) => legalMoves > 0);
    candidates.sort(
      (a, b) =>
        b.legalMoves - a.legalMoves ||
        Number(a.isBeforeFen) - Number(b.isBeforeFen) ||
        Number(a.isRepeated) - Number(b.isRepeated) ||
        Number(a.isMention) - Number(b.isMention) ||
        Number(b.node === current) - Number(a.node === current) ||
        Number(a.isAnswered) - Number(b.isAnswered)
    );
    return candidates[0]?.node;
  }

  // "… ideas such as 5.Qa4+" in a comment on move 2: a numbered move that the tree plays later from the comment's position
  function findLaterParent(plyBefore: number, san: string): PositionNode | undefined {
    const nodes = [anchor];
    for (let node = nodes.shift(); node; node = nodes.shift()) {
      if (node.ply === plyBefore) {
        const board = boardOf(node)?.clone();
        const move = board && parseSan(board, san);
        if (!move) continue;
        board.play(move);
        const fen = makeFen(board.toSetup());
        if ([node.nextPosition, ...node.variations].some((followUp) => followUp?.fen === fen)) return node;
      } else if (node.ply < plyBefore) {
        nodes.push(...[node.nextPosition, ...node.variations].filter((followUp) => !!followUp));
      }
    }
    return undefined;
  }

  // "… for instance Bd6 19.c5": the move after the prose belongs to the line if the next numbered move needs it
  function isNeededByNextMove(node: PositionNode, index: number) {
    const next = segments.slice(index + 1).find((segment): segment is CommentMove => segment.type === "move");
    return next?.plyBefore === node.ply + 1 && countLegalMoves(node, index) > 1;
  }

  let textSinceMove = "";
  return segments.map((segment, index) => {
    if (segment.type === "fen") {
      const position = path.find((node) => node.fen === segment.fen) ?? createStart(segment.fen);
      fen = position && { position, earlier: [...reached] };
      current = undefined;
      return segment;
    }
    if (segment.type === "text") {
      textSinceMove += segment.text;
      for (const bracket of segment.text.match(/[()]/g) ?? []) {
        if (bracket === "(") bracketStack.push({ current, fen });
        else if (bracketStack.length) ({ current, fen } = bracketStack.pop()!);
      }
      return segment;
    }

    const isAdjacent = isGap(textSinceMove);
    textSinceMove = "";
    const { san, plyBefore, annotations } = segment;
    if (!san) return segment;

    let parent: PositionNode | undefined;
    if (plyBefore !== undefined)
      parent = findParent(plyBefore, san.replace(/[+#]$/, ""), index, isAdjacent) ?? findLaterParent(plyBefore, san);
    else if (current && (isAdjacent || isNeededByNextMove(current, index))) parent = current;
    else return segment;

    const position = parent && play(parent, san, annotations);
    if (position && !reached.includes(position)) reached.push(position);
    if (position || plyBefore !== undefined) {
      if (parent !== current) previousLine = current;
      current = position;
    }
    return position ? { ...segment, position } : segment;
  });
}

function createStart(fen: string): PositionNode | undefined {
  const board = readBoard(fen);
  return board && { id: crypto.randomUUID(), fen, ply: plyOf(board), variations: [], isInComment: true };
}

function readBoard(fen: string) {
  return parseFen(fen)
    .chain((setup) => Chess.fromSetup(setup))
    .unwrap(
      (board) => board,
      () => undefined
    );
}

function plyOf(board: Chess) {
  return (board.fullmoves - 1) * 2 + (board.turn === "black" ? 1 : 0);
}

// Text between two moves of the same line: spaces and symbols like "!?" or "⩲"
function isGap(text: string) {
  return !/[\p{L}\p{N}.,;:()/–-]/u.test(text);
}
