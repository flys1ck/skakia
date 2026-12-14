import { Key, Piece } from "@lichess-org/chessground/types";
import { type PositionAnnotations, parseAnnotations } from "@utilities/annotations";
import type { CommentSegment } from "@utilities/comment";
import { linkCommentMoves } from "@utilities/commentSidelines";
import { toChessMove } from "@utilities/move";
import { NormalMove, Position, opposite } from "chessops";
import { makeFen, parseFen } from "chessops/fen";
import { ChildNode, PgnNodeData, parsePgn, startingPosition } from "chessops/pgn";
import { parseSan } from "chessops/san";
import { computed, ref } from "vue";

export interface ChessMove {
  source: Key;
  destination: Key;
  san: string;
  piece: Piece;
  isCheck: boolean;
  isCapture: boolean;
  annotations?: number[];
}

// a node describes a position
export interface PositionNode extends PositionAnnotations {
  // unique id
  id: string;
  fen: string;
  // amount of half moves played
  ply: number;
  // move is undefined, in the starting position
  move?: ChessMove;
  nextPosition?: PositionNode;
  // last played move before current fen position was reached
  previousPosition?: PositionNode;
  variations: PositionNode[];
  // only available on variations
  startingComment?: CommentSegment[];
  // the position is only reachable from the text of a comment, the tree has no entry for it
  isInComment?: boolean;
}

interface AddMoveOptions extends PositionAnnotations {
  move?: ChessMove;
  startingComment?: CommentSegment[];
}

export function useGameTree() {
  const root = ref<PositionNode>();
  const activeNode = ref<PositionNode>();

  // Adding a move that already continues the active node selects that node instead of duplicating it.
  function addNode(fen: string, options?: AddMoveOptions): PositionNode {
    const parent = activeNode.value;
    const node =
      (parent && findFollowUp(parent, options?.move?.san)) ??
      insertNode(parent && (toTreeNode(parent) ?? parent), fen, options);

    setActiveNode(node);
    return node;
  }

  function insertNode(parent: PositionNode | undefined, fen: string, options?: AddMoveOptions): PositionNode {
    const newNode: PositionNode = {
      ...options,
      id: crypto.randomUUID(),
      fen,
      ply: parent ? parent.ply + 1 : startingPly(fen),
      previousPosition: parent,
      variations: [],
      isInComment: parent?.isInComment,
    };

    if (!root.value) root.value = newNode;
    if (parent?.nextPosition) parent.variations.push(newNode);
    else if (parent) parent.nextPosition = newNode;
    return newNode;
  }

  /**
   * Adds a line next to the move that follows `parent`, without leaving the active position. Moves that are already in
   * the tree are kept, so adding the same line twice changes nothing.
   */
  function addVariation(parent: PositionNode, moves: { fen: string; move: ChessMove }[], startingComment: string) {
    let node = parent;
    moves.forEach(({ fen, move }, index) => {
      node =
        findFollowUp(node, move.san) ??
        insertNode(node, fen, {
          move,
          startingComment: index === 0 ? [{ type: "text", text: startingComment }] : undefined,
        });
    });
  }

  // A move played after a sideline from a comment needs that sideline in the tree, or the move list could not show it.
  // Sidelines that start from a position of their own have no place in the tree.
  function toTreeNode(node: PositionNode): PositionNode | undefined {
    if (!node.isInComment) return node;

    const parent = node.previousPosition && toTreeNode(node.previousPosition);
    return parent && (findFollowUp(parent, node.move?.san) ?? insertNode(parent, node.fen, { move: node.move }));
  }

  function setActiveNode(node: PositionNode) {
    activeNode.value = node;
  }

  function reset() {
    root.value = undefined;
    activeNode.value = undefined;
  }

  function fromPgn(pgn: string) {
    const games = parsePgn(pgn);
    if (games.length === 0) return;
    reset();

    const game = games[0];
    const pos = startingPosition(game.headers).unwrap();
    const rootNode = addNode(makeFen(pos.toSetup()), parseAnnotations(game.comments));

    const parseChild = (
      parent: PositionNode,
      child: ChildNode<PgnNodeData>,
      position: Position,
      previousMove?: NormalMove
    ) => {
      const isNullMove = child.data.san === "--";
      // a null move keeps showing the move before it
      const move = isNullMove ? previousMove : (parseSan(position, child.data.san) as NormalMove | undefined);
      if (!move) return;

      const color = position.turn;
      const role = position.board.getRole(isNullMove ? move.to : move.from)!;
      if (isNullMove) {
        if (position.turn === "black") position.fullmoves += 1;
        position.turn = opposite(position.turn);
        position.epSquare = undefined;
      } else {
        position.play(move);
      }

      // written before the move, so its shapes belong to the position the move is played from
      const { comment: startingComment, shapes: startingShapes } = parseAnnotations(child.data.startingComments);
      if (startingShapes) parent.shapes = [...(parent.shapes ?? []), ...startingShapes];

      setActiveNode(parent);
      const node = addNode(makeFen(position.toSetup()), {
        move: toChessMove(move, child.data.san, { role, color }, child.data.nags),
        ...parseAnnotations(child.data.comments),
        startingComment,
      });

      child.children.forEach((grandchild) => parseChild(node, grandchild, position.clone(), move));
    };
    game.moves.children.forEach((child) => parseChild(rootNode, child, pos.clone()));

    if (!root.value) return;
    linkComments(root.value);
    setActiveNode(root.value);
  }

  // Runs on the finished tree, so that comments can point to the moves that are already in it
  function linkComments(start: PositionNode) {
    const nodes = [start];
    for (let node = nodes.pop(); node; node = nodes.pop()) {
      if (node.comment) node.comment = linkCommentMoves(node.comment, node);
      if (node.startingComment && node.previousPosition)
        node.startingComment = linkCommentMoves(node.startingComment, node.previousPosition);
      nodes.push(...node.variations, ...(node.nextPosition ? [node.nextPosition] : []));
    }
  }

  const mainline = computed(() => {
    const nodes: PositionNode[] = [];
    for (let node = root.value; node; node = node.nextPosition) nodes.push(node);
    return nodes;
  });

  return {
    root,
    activeNode,
    mainline,
    setActiveNode,
    addNode,
    addVariation,
    reset,
    fromPgn,
  };
}

function findFollowUp(node: PositionNode, san: string | undefined) {
  return [node.nextPosition, ...node.variations].find((followUp) => followUp && followUp.move?.san === san);
}

function startingPly(fen: string) {
  const setup = parseFen(fen).unwrap();
  return (setup.fullmoves - 1) * 2 + (setup.turn === "black" ? 1 : 0);
}
