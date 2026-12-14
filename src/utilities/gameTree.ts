import type { DrawShape } from "@lichess-org/chessground/draw";
import type { Key, Piece } from "@lichess-org/chessground/types";

export interface ChessMove {
  source: Key;
  destination: Key;
  san: string;
  piece: Piece;
  isCheck: boolean;
  isCapture: boolean;
  annotations?: number[];
}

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

export interface PositionAnnotations {
  comment?: CommentSegment[];
  // arrows and highlighted squares
  shapes?: DrawShape[];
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
