import type { PositionNode } from "@composables/useGameTree";
import type { Game, PgnNodeData } from "chessops/pgn";
import { getPositionKey } from "./move";
import { type GameColor, getPlayerColor } from "./normalizer";

export interface PlayedGame {
  // undefined when the user didn't play in this game
  playerColor?: GameColor;
  plyCount: number;
}

export interface StudiedMove {
  position_key: string;
  san: string;
}

export interface StudyExit {
  title: string;
  studiedMoves: string[];
  // the position whose study lines explain the exit
  position: PositionNode;
}

export function describePlayedGame(game: Game<PgnNodeData>, username: string): PlayedGame {
  const white = { name: game.headers.get("White") ?? "" };
  const black = { name: game.headers.get("Black") ?? "" };
  return {
    playerColor: getPlayerColor({ players: { white, black } }, username),
    plyCount: [...game.moves.mainline()].length,
  };
}

/**
 * `studiedMoves` keeps its order within a position, so pass the most studied moves first.
 */
export function compareWithStudies(nodes: PositionNode[], studiedMoves: StudiedMove[], playerColor?: GameColor) {
  const movesByPosition = new Map<string, string[]>();
  for (const { position_key, san } of studiedMoves) {
    const moves = movesByPosition.get(position_key) ?? [];
    moves.push(san);
    movesByPosition.set(position_key, moves);
  }

  const studiedNodeIds = new Set<string>();
  // keyed by the node of the first move outside the studies
  const exits = new Map<string, StudyExit>();
  for (const node of nodes) {
    const previous = node.previousPosition;
    if (!node.move || !previous) continue;

    const alternatives = movesByPosition.get(getPositionKey(previous.fen)) ?? [];
    const san = stripSuffix(node.move.san);
    if (alternatives.some((alternative) => stripSuffix(alternative) === san)) {
      studiedNodeIds.add(node.id);
      continue;
    }
    if (!studiedNodeIds.has(previous.id)) continue;

    exits.set(
      node.id,
      alternatives.length
        ? {
            title: `${describePlayer(node.move.piece.color, playerColor)} left your studies`,
            studiedMoves: alternatives.map((alternative) => `${moveNumberLabel(node.ply)}${alternative}`),
            position: previous,
          }
        : { title: "Your studies end here", studiedMoves: [], position: previous.previousPosition ?? previous }
    );
  }
  return { studiedNodeIds, exits };
}

// PGN sources disagree on check marks, and some put annotations into the move itself
function stripSuffix(san: string) {
  return san.replace(/[+#!?]+$/, "");
}

function describePlayer(color: GameColor, playerColor?: GameColor) {
  if (!playerColor) return color === "white" ? "White" : "Black";
  return color === playerColor ? "You" : "Opponent";
}

function moveNumberLabel(ply: number) {
  return `${Math.ceil(ply / 2)}${ply % 2 === 1 ? "." : "..."}`;
}
