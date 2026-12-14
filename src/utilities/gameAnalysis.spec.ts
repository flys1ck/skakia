import { useGameTree } from "@composables/useGameTree";
import { describe, expect, it } from "vitest";
import { type AnalyzedPosition, getAccuracies, getFinishedScore, getWinPercent, reviewMoves } from "./gameAnalysis";
import type { Score } from "./score";

function readGame(pgn: string) {
  const tree = useGameTree();
  tree.fromPgn(pgn);
  return tree.mainline.value;
}

function analyzed(...scores: (number | Score)[]): AnalyzedPosition[] {
  return scores.map((score) => ({ score: typeof score === "number" ? { centipawns: score } : score, bestLine: [] }));
}

describe("getFinishedScore", () => {
  it("scores checkmate, stalemate and missing mating material without the engine", () => {
    expect(getFinishedScore(readGame("1. f3 e5 2. g4 Qh4# 0-1").at(-1)!.fen)).toEqual({ winner: "black" });
    expect(getFinishedScore("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")).toEqual({ centipawns: 0 });
    expect(getFinishedScore("7k/8/6K1/8/8/8/8/8 b - - 0 1")).toEqual({ centipawns: 0 });
    expect(getFinishedScore(readGame("1. e4 *").at(-1)!.fen)).toBeUndefined();
  });
});

describe("getWinPercent", () => {
  it("is even at 0.00 and treats a mate like a ten pawn lead", () => {
    expect(getWinPercent({ centipawns: 0 })).toBe(50);
    expect(getWinPercent({ centipawns: 100 })).toBeCloseTo(59.1, 1);
    expect(getWinPercent({ mate: -4 })).toBe(getWinPercent({ centipawns: -1500 }));
    expect(getWinPercent({ winner: "white" })).toBe(getWinPercent({ mate: 1 }));
  });
});

describe("reviewMoves", () => {
  const game = readGame("1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 *");

  it("judges each move by the winning chances its player lost", () => {
    const moves = reviewMoves(game, analyzed(30, 30, 90, -30, -30, 400, 400));
    expect(moves.map(({ color, judgment }) => [color, judgment])).toEqual([
      ["white", undefined],
      ["black", "inaccuracy"],
      ["white", "mistake"],
      ["black", undefined],
      ["white", undefined],
      ["black", undefined],
    ]);
    expect(reviewMoves(game, analyzed(30, 30, 30, 30, 300, 30, 30))[3].judgment).toBe("blunder");
  });

  it("judges a move that allows or misses a mate", () => {
    const moves = reviewMoves(game, analyzed(0, { mate: -3 }, 0, 0, { mate: 2 }, { mate: 1 }, { winner: "white" }));
    expect(moves.map(({ judgment }) => judgment)).toEqual([
      "blunder",
      "blunder",
      undefined,
      "blunder",
      undefined,
      undefined,
    ]);
  });

  it("knows who moved first in a game from a custom position", () => {
    const fromBlack = readGame(
      '[SetUp "1"]\n[FEN "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"]\n\n1... e5 2. Nf3 *'
    );
    expect(reviewMoves(fromBlack, analyzed(0, 300, 300)).map(({ color, judgment }) => [color, judgment])).toEqual([
      ["black", "blunder"],
      ["white", undefined],
    ]);
  });

  it("skips moves that are not analyzed on both sides", () => {
    const positions = [undefined, undefined, ...analyzed(0, 0, 0, 0, 0)];
    expect(reviewMoves(game, positions).map(({ index }) => index)).toEqual([3, 4, 5, 6]);
  });

  it("suggests the engine's line for mistakes and blunders only", () => {
    const positions = analyzed(0, 0, 0, -120, -120, -120, 0);
    positions[2].bestLine = ["d2d4", "e5d4"];
    positions[5].bestLine = ["g8f6", "e1g1", "f8c5"];
    const moves = reviewMoves(game, positions);
    expect(moves[2].betterLine.map(({ san }) => san)).toEqual(["d4", "exd4"]);
    expect(moves[5].betterLine.map(({ san }) => san)).toEqual(["Nf6", "O-O", "Bc5"]);

    positions[3].score = { centipawns: -60 };
    expect(reviewMoves(game, positions)[2]).toMatchObject({ judgment: "inaccuracy", betterLine: [] });
  });

  it("does not fault the move the engine wanted", () => {
    const positions = analyzed(0, 0, 0, -300, -300, -300, -300);
    positions[2].bestLine = ["g1f3", "b8c6"];
    expect(reviewMoves(game, positions)[2].judgment).toBeUndefined();
  });
});

describe("getAccuracies", () => {
  const game = readGame("1. e4 e5 2. Nf3 Nc6 *");

  it("is 100 for a game without losses and drops for the player who errs", () => {
    expect(getAccuracies(game, analyzed(20, 20, 20, 20, 20))).toEqual({ white: 100, black: 100 });

    const { white, black } = getAccuracies(game, analyzed(20, 20, 20, -400, -400));
    expect(white).toBeLessThan(60);
    expect(black).toBe(100);
  });

  it("is undefined for a player without moves", () => {
    expect(getAccuracies(game.slice(0, 2), analyzed(20, 20))).toEqual({ white: 100, black: undefined });
  });
});
