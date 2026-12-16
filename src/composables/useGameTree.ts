import { parseAnnotations } from "@utilities/annotations";
import { linkCommentMoves } from "@utilities/commentSidelines";
import type { ChessMove, CommentMove, CommentSegment, PositionAnnotations, PositionNode } from "@utilities/gameTree";
import { toChessMove } from "@utilities/move";
import { NormalMove, Position, opposite } from "chessops";
import { makeFen, parseFen } from "chessops/fen";
import { ChildNode, PgnNodeData, parsePgn, startingPosition } from "chessops/pgn";
import { makeSan, parseSan } from "chessops/san";
import { type InjectionKey, type ShallowRef, computed, ref, shallowRef, toRaw } from "vue";

// Lets the move list ask which mention of the active move was clicked, see `activeMention`
export const ACTIVE_MENTION: InjectionKey<Readonly<ShallowRef<CommentMove | undefined>>> = Symbol("activeMention");

interface AddMoveOptions extends PositionAnnotations {
  move?: ChessMove;
  startingComment?: CommentSegment[];
}

export function useGameTree() {
  const root = ref<PositionNode>();
  const activeNode = ref<PositionNode>();
  // A comment can mention a move of the tree, such as "5.Qa4+" in a comment on move 2. Selecting the move there
  // highlights only that mention, not also the move list.
  const activeMention = shallowRef<CommentMove>();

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

  function setActiveNode(node: PositionNode, mention?: CommentMove) {
    activeNode.value = node;
    activeMention.value = mention && toRaw(mention);
  }

  function reset() {
    root.value = undefined;
    activeNode.value = undefined;
    activeMention.value = undefined;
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
      siblings: number,
      previousMove?: NormalMove
    ) => {
      const isNullMove = child.data.san === "--";
      // a null move keeps showing the move before it, or the king that passes if it is the first move
      const move = isNullMove
        ? (previousMove ?? passingKing(position))
        : (parseSan(position, child.data.san) as NormalMove | undefined);
      if (!move) return;

      // written before the move, so its shapes belong to the position the move is played from
      const { comment: startingComment, shapes: startingShapes } = parseAnnotations(child.data.startingComments);
      const annotations = parseAnnotations(child.data.comments);
      // "1. --" on its own, as courses start an introduction, shows nothing
      const isOnlyMove = !previousMove && !child.children.length && siblings === 1;
      if (isNullMove && isOnlyMove && !annotations.comment && !startingComment) return;

      const color = position.turn;
      const role = position.board.getRole(isNullMove ? move.to : move.from)!;
      // Courses write moves as "Nge2" without need, or "Ne3" for a mate. The move list and the comparison with played
      // moves need the standard notation.
      const san = isNullMove ? "--" : makeSan(position, move);
      if (isNullMove) {
        if (position.turn === "black") position.fullmoves += 1;
        position.turn = opposite(position.turn);
        position.epSquare = undefined;
      } else {
        position.play(move);
      }

      if (startingShapes) parent.shapes = [...(parent.shapes ?? []), ...startingShapes];

      // Courses repeat a move in a variation to say something about it: "3. Nf3 ( { They usually start with } 3. Nf3 )".
      // Only a repeat that says nothing is the same move.
      const options = {
        move: toChessMove(move, san, { role, color }, child.data.nags),
        ...annotations,
        startingComment,
      };
      const saysSomething = !!(startingComment || startingShapes || annotations.comment || annotations.shapes);
      const node =
        (!saysSomething && !child.data.nags?.length && findFollowUp(parent, san)) ||
        insertNode(parent, makeFen(position.toSetup()), options);

      child.children.forEach((grandchild) =>
        parseChild(node, grandchild, position.clone(), child.children.length, move)
      );
    };
    game.moves.children.forEach((child) => parseChild(rootNode, child, pos.clone(), game.moves.children.length));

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
    activeMention,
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

// A null move as the first move has no move before it to keep showing
function passingKing(position: Position): NormalMove | undefined {
  const king = position.board.kingOf(position.turn);
  return king === undefined ? undefined : { from: king, to: king };
}

function startingPly(fen: string) {
  const setup = parseFen(fen).unwrap();
  return (setup.fullmoves - 1) * 2 + (setup.turn === "black" ? 1 : 0);
}
