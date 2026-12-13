import { useGameTree } from "@composables/useGameTree";
import { describe, expect, it } from "vitest";
import { getEnginePosition, getEngineThreads } from "./engine";

function getLastPosition(pgn: string) {
  const tree = useGameTree();
  tree.fromPgn(pgn);
  return getEnginePosition(tree.mainline.value.at(-1)!);
}

describe("getEngineThreads", () => {
  it.each([
    [1, 1],
    [2, 1],
    [4, 2],
    [8, 6],
    [32, 8],
  ])("uses %i logical cores for %i threads", (cores, threads) => {
    expect(getEngineThreads(cores)).toBe(threads);
  });
});

describe("getEnginePosition", () => {
  it("sends the moves of a repetition", () => {
    expect(getLastPosition("1. Nf3 Nf6 2. Ng1 Ng8 *")).toBe(
      "fen rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1 moves g1f3 g8f6 f3g1 f6g8"
    );
  });

  it("starts after the last pawn move, capture or castling", () => {
    expect(getLastPosition("1. e4 e5 2. Nf3 Nc6 *")).toMatch(/ w KQkq - 0 2 moves g1f3 b8c6$/);
    expect(getLastPosition("1. e4 e5 2. Nf3 Nc6 3. Nxe5 Nf6 *")).toMatch(/ b KQkq - 0 3 moves g8f6$/);
    expect(getLastPosition("1. e4 e5 2. Nf3 Nf6 3. Bc4 Bc5 4. O-O Nc6 *")).toMatch(/ b kq - 5 4 moves b8c6$/);
  });

  it("starts after a null move, which the engine would reject", () => {
    expect(getLastPosition("1. Nf3 -- 2. Nc3 Nc6 *")).toMatch(/ w KQkq - \d+ 2 moves b1c3 b8c6$/);
  });

  it("sends only the FEN when no reversible move led to the position", () => {
    expect(getLastPosition("1. e4 *")).toMatch(/^fen \S+ b KQkq - 0 1$/);
  });
});
