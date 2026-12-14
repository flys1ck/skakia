import type { GameColor } from "@utilities/normalizer";

/**
 * An evaluation from White's point of view. `winner` stands for a checkmate that is already on the board.
 */
export type Score = { centipawns: number } | { mate: number } | { winner: GameColor };

export interface FormattedScore {
  text: string;
  favoredColor?: GameColor;
}

export function toWhitesView(score: { centipawn?: number; mate?: number }, turn: GameColor): Score | undefined {
  const sign = turn === "white" ? 1 : -1;
  if (score.mate !== undefined) return { mate: score.mate * sign };
  if (score.centipawn !== undefined) return { centipawns: score.centipawn * sign };
  return undefined;
}

export function formatScore(score: Score): FormattedScore {
  if ("winner" in score) return { text: "#", favoredColor: score.winner };
  if ("mate" in score) {
    return {
      text: `${score.mate < 0 ? "-" : ""}#${Math.abs(score.mate)}`,
      favoredColor: score.mate > 0 ? "white" : "black",
    };
  }

  const pawns = score.centipawns / 100;
  if (pawns === 0) return { text: "0.00" };
  return { text: `${pawns > 0 ? "+" : ""}${pawns.toFixed(2)}`, favoredColor: pawns > 0 ? "white" : "black" };
}
