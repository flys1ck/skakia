import type { TablebaseMove } from "@flys1ck/lichess-client";
import { describe, expect, it } from "vitest";
import { countPieces, getMateText, getProgressText, getTablebaseVerdict, groupTablebaseMoves } from "./tablebase";

function createMove(move: Partial<TablebaseMove>): TablebaseMove {
  return { uci: "a1a2", san: "Ka2", category: "draw", ...move };
}

describe("countPieces", () => {
  it("should count kings, pieces and pawns of both sides", () => {
    expect(countPieces("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")).toBe(32);
    expect(countPieces("4k3/6KP/8/8/8/8/7p/8 w - - 0 1")).toBe(4);
  });
});

describe("getTablebaseVerdict", () => {
  it("should name the winner from the side to move", () => {
    expect(getTablebaseVerdict({ category: "win" }, "white")).toBe("White wins");
    expect(getTablebaseVerdict({ category: "win" }, "black")).toBe("Black wins");
    expect(getTablebaseVerdict({ category: "loss" }, "white")).toBe("Black wins");
  });

  it("should call wins prevented by the 50-move rule a draw", () => {
    expect(getTablebaseVerdict({ category: "cursed-win" }, "white")).toBe("Draw by 50-move rule");
    expect(getTablebaseVerdict({ category: "blessed-loss" }, "white")).toBe("Draw by 50-move rule");
  });

  it("should describe finished games", () => {
    expect(getTablebaseVerdict({ category: "loss", checkmate: true }, "black")).toBe("Checkmate, White wins");
    expect(getTablebaseVerdict({ category: "draw", stalemate: true }, "black")).toBe("Stalemate");
  });
});

describe("groupTablebaseMoves", () => {
  it("should group by the result for the player making the move and keep the order", () => {
    const groups = groupTablebaseMoves([
      createMove({ san: "h8=Q+", category: "loss" }),
      createMove({ san: "h8=R+", category: "loss" }),
      createMove({ san: "Kg8", category: "draw" }),
      createMove({ san: "Kf6", category: "win" }),
    ]);

    expect(groups.map(({ heading, moves }) => [heading, moves.map((move) => move.san)])).toEqual([
      ["Winning", ["h8=Q+", "h8=R+"]],
      ["Drawn", ["Kg8"]],
      ["Losing", ["Kf6"]],
    ]);
  });
});

describe("getMateText", () => {
  it("should count the listed move as part of the mate", () => {
    expect(getMateText(createMove({ category: "loss", dtm: -16 }))).toBe("Mate in 9");
    expect(getMateText(createMove({ category: "loss", dtm: -2 }))).toBe("Mate in 2");
    expect(getMateText(createMove({ category: "loss", dtm: 0, checkmate: true }))).toBe("Checkmate");
  });

  it("should count the opponent's moves when losing", () => {
    expect(getMateText(createMove({ category: "win", dtm: 1 }))).toBe("Mated in 1");
    expect(getMateText(createMove({ category: "win", dtm: 19 }))).toBe("Mated in 10");
  });

  it("should leave out mates that are unknown or prevented by the 50-move rule", () => {
    expect(getMateText(createMove({ category: "loss", dtm: null }))).toBeUndefined();
    expect(getMateText(createMove({ category: "blessed-loss", dtm: -120 }))).toBeUndefined();
    expect(getMateText(createMove({ category: "draw", dtm: 0 }))).toBeUndefined();
  });
});

describe("getProgressText", () => {
  it("should name moves that reset the 50-move counter", () => {
    expect(getProgressText(createMove({ san: "Kxa2", zeroing: true, dtz: -4 }))).toBe("Capture");
    expect(getProgressText(createMove({ san: "h8=Q+", zeroing: true, dtz: -2 }))).toBe("Pawn move");
  });

  it("should show the distance for other moves", () => {
    expect(getProgressText(createMove({ category: "loss", dtz: -12 }))).toBe("DTZ 12");
    expect(getProgressText(createMove({ dtz: 0 }))).toBeUndefined();
  });

  it("should prefer the reason a move ends the game", () => {
    expect(getProgressText(createMove({ stalemate: true, zeroing: true }))).toBe("Stalemate");
    expect(getProgressText(createMove({ insufficient_material: true, zeroing: true }))).toBe("Insufficient material");
  });
});
