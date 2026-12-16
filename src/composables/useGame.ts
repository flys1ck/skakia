import { Position, useChessground } from "@composables/useChessground";
import { useGameTree } from "@composables/useGameTree";
import { type PromotionPiece, usePromotion } from "@composables/usePromotion";
import { DrawShape } from "@lichess-org/chessground/draw";
import { Color, Key, Piece } from "@lichess-org/chessground/types";
import { playAudio, preloadAudio } from "@services/audio";
import { getMoveBadge } from "@utilities/annotations";
import type { ChessMove, CommentMove, PositionNode } from "@utilities/gameTree";
import { getPositionKey, isPromotion } from "@utilities/move";
import { type LineMove, lineMoveToChessMove } from "@utilities/moves";
import { Chess } from "chessops/chess";
import { makeFen, parseFen } from "chessops/fen";
import { makeSanAndPlay } from "chessops/san";
import { parseSquare } from "chessops/util";
import { ref, shallowRef } from "vue";

export function useGame() {
  let pos = Chess.default();
  let board: ReturnType<typeof useChessground> | undefined;
  const tree = useGameTree();
  const fen = ref(makeFen(pos.toSetup()));
  const orientation = shallowRef<Color>("white");

  const { isPromoting, promotionColor, promotionSquare, promotionStyles, startPromotion, placePromotion } =
    usePromotion(() => board?.getOrientation() ?? "white");

  let temporaryShapes: DrawShape[] = [];
  let persistentShapes: DrawShape[] = [];

  function initializeBoard(element: HTMLElement, options?: { orientation: "white" | "black" }) {
    // A game kept while visiting a study comes back on a new board: nothing is hovered, evaluated or mid-promotion any more.
    temporaryShapes = [];
    persistentShapes = [];
    isPromoting.value = false;

    board = useChessground(element, {
      orientation: board?.getOrientation() ?? options?.orientation,
      position: getActivePosition(),
      onMove: processMove,
    });
    orientation.value = board.getOrientation();
    drawShapes();
    preloadAudio();
  }

  function getActivePosition(): Position {
    const activeMove = tree.activeNode.value?.move;
    return {
      fen: fen.value,
      turnColor: pos.turn,
      lastMove: getLastMove(activeMove),
      isCheck: pos.isCheck(),
    };
  }

  function resetBoard() {
    pos.reset();
    fen.value = makeFen(pos.toSetup());
    isPromoting.value = false;

    // reset board
    board?.setPosition({ fen: fen.value, turnColor: pos.turn });

    // reset game tree to starting position
    tree.reset();
    tree.addNode(fen.value);
    drawShapes();
  }

  function loadPgn(pgn: string) {
    isPromoting.value = false;
    tree.fromPgn(pgn);
    if (tree.root.value) setActivePosition(tree.root.value);
  }

  function playMove(source: Key, destination: Key) {
    board?.move(source, destination);
  }

  function toPreviousMove() {
    const previousPosition = tree.activeNode.value?.previousPosition;
    if (!previousPosition) return;

    setActivePosition(previousPosition);
  }

  function toNextMove() {
    const nextPosition = tree.activeNode.value?.nextPosition;
    if (!nextPosition) return;
    if (nextPosition.move?.san !== "--") {
      playAudio(nextPosition.move?.isCapture ? "capture" : "move");
    }

    setActivePosition(nextPosition);
  }

  function toFirstMove() {
    const root = tree.root.value;
    if (!root) return;

    setActivePosition(root);
  }

  function toLastMove() {
    let node = tree.activeNode.value?.nextPosition;
    while (node?.nextPosition) {
      node = node.nextPosition;
    }
    if (!node) return;

    setActivePosition(node);
  }

  function processMove(source: Key, destination: Key, options?: { promotionPiece?: PromotionPiece }) {
    if (source === "a0" || destination === "a0") return;

    // fix lichess sending UCI for castling as `e1h1, `e1a1` (adheres to chess960 option for chess engines)
    const sourcePieceRole = pos.board.getRole(parseSquare(source));
    let fixedDestination = destination;
    const uci = `${source}${destination}`;
    if (sourcePieceRole === "king" && (uci === "e1a1" || uci === "e1h1" || uci === "e8a8" || uci === "e8h8")) {
      switch (uci) {
        case "e1a1":
          fixedDestination = "c1";
          break;
        case "e1h1":
          fixedDestination = "g1";
          break;
        case "e8a8":
          fixedDestination = "c8";
          break;
        case "e8h8":
          fixedDestination = "g8";
          break;
      }
    }
    const targetPieceRole = pos.board.getRole(parseSquare(fixedDestination));

    const piece = board?.getPiece(fixedDestination);
    if (!piece) return;
    if (isPromotion(fixedDestination, piece.role)) {
      startPromotion(fixedDestination, pos.turn);
      return;
    }

    // handle promotion
    const san = makeSanAndPlay(pos, {
      from: parseSquare(source),
      to: parseSquare(fixedDestination),
      promotion: options?.promotionPiece,
    });
    const isEnPassant = sourcePieceRole === "pawn" && targetPieceRole === undefined && source[0] !== destination[0];
    const isCapture = san.includes("x");
    const isCheck = pos.isCheck();

    // remove en passanted pawn
    if (isEnPassant) board?.setPiece((fixedDestination[0] + source[1]) as Key, undefined);

    // play move audio
    if (isCapture) {
      playAudio("capture");
    } else {
      playAudio("move");
    }

    fen.value = makeFen(pos.toSetup());
    board?.setTurn(fen.value, pos.turn);
    // marks the king of the side to move, so the turn has to be set first
    if (isCheck) board?.setCheck();
    // add recent move to game tree
    const nodeMove: ChessMove = {
      source: source,
      destination: fixedDestination,
      san: san,
      isCapture,
      isCheck,
      piece: piece,
    };
    tree.addNode(fen.value, { move: nodeMove });
    drawShapes();
  }

  function cancelPromotion() {
    // The board already shows the pawn on its last rank, so it goes back to the position before that move
    board?.setPosition(getActivePosition());
    isPromoting.value = false;
  }

  function promote(promotionPiece: PromotionPiece) {
    const piece: Piece = {
      role: promotionPiece,
      color: pos.turn,
      promoted: true,
    };
    const lastMove = board?.getLastMove();
    if (!lastMove) return;

    board?.setPiece(promotionSquare.value, piece);
    processMove(lastMove[0], lastMove[1], { promotionPiece });
    isPromoting.value = false;
  }

  // `mention` is the move of a comment that was clicked to select a move of the tree
  function setActivePosition(node: PositionNode, mention?: CommentMove) {
    const fen_ = parseFen(node.fen).unwrap();
    pos = Chess.fromSetup(fen_).unwrap();

    const position: Position = {
      fen: node.fen,
      turnColor: pos.turn,
      lastMove: getLastMove(node.move),
      isCheck: pos.isCheck(),
    };

    board?.setPosition(position);
    fen.value = node.fen;
    tree.setActiveNode(node, mention);
    drawShapes();
  }

  function setActivePositionByKey(positionKey: string) {
    const find = (node: PositionNode | undefined): PositionNode | undefined => {
      if (!node) return undefined;
      if (getPositionKey(node.fen) === positionKey) return node;
      return find(node.nextPosition) ?? node.variations.map(find).find((match) => match);
    };
    const node = find(tree.root.value);
    if (node) setActivePosition(node);
  }

  function toggleOrientation() {
    board?.toggleOrientation();
    if (board) orientation.value = board.getOrientation();
    if (isPromoting.value) placePromotion();
  }

  function setOrientation(orientation: Color) {
    if (board?.getOrientation() !== orientation) toggleOrientation();
  }

  function setAutoShapes(shapes: DrawShape[], type: "temporary" | "persistent" = "persistent") {
    if (type === "temporary") {
      if (shapes === temporaryShapes) return;
      temporaryShapes = shapes;
    } else {
      if (shapes === persistentShapes) return;
      persistentShapes = shapes;
    }
    drawShapes();
  }

  function drawShapes() {
    const { move, shapes: annotatedShapes = [] } = tree.activeNode.value ?? {};
    const badge = getMoveBadge(move);
    const shapes = [...annotatedShapes, ...persistentShapes, ...(badge ? [badge] : [])];
    board?.setAutoShapes(temporaryShapes.length ? temporaryShapes : shapes);
  }

  function playLine(moves: LineMove[]) {
    let node = tree.activeNode.value;
    for (const move of moves) node = tree.addNode(move.fen, { move: lineMoveToChessMove(move) });
    if (!node) return;

    playAudio(node.move?.isCapture ? "capture" : "move");
    setActivePosition(node);
  }

  return {
    fen,
    orientation,
    tree,
    isPromoting,
    promotionColor,
    promotionStyles,
    initializeBoard,
    resetBoard,
    loadPgn,
    cancelPromotion,
    promote,
    setActivePosition,
    setActivePositionByKey,
    toggleOrientation,
    setOrientation,
    playMove,
    playLine,
    setAutoShapes,
    drawShapes,
    toPreviousMove,
    toNextMove,
    toFirstMove,
    toLastMove,
  };
}

// A null move as the first move has no squares to show
function getLastMove(move: ChessMove | undefined): Key[] | undefined {
  return move && move.source !== move.destination ? [move.source, move.destination] : undefined;
}
