import type { ChessMove } from "@utilities/gameTree";
import { describe, expect, it } from "vitest";
import { getMoveBadge, parseAnnotations } from "./annotations";

describe("parseAnnotations", () => {
  it("reads arrows and highlighted squares", () => {
    expect(parseAnnotations(["[%csl Rd5,Yb7][%cal Gb3d1,Bg8f6] Watch d5"])).toMatchObject({
      comment: [
        { type: "text", text: "Watch " },
        { type: "move", text: "d5" },
      ],
      shapes: [
        { orig: "d5", dest: undefined, brush: "red" },
        { orig: "b7", dest: undefined, brush: "yellow" },
        { orig: "b3", dest: "d1", brush: "green" },
        { orig: "g8", dest: "f6", brush: "blue" },
      ],
    });
  });

  it("combines several comments on one move", () => {
    expect(parseAnnotations(["First.", "[%cal Ge2e4]", "Second."])).toMatchObject({
      comment: [{ type: "text", text: expect.stringMatching(/^First\.\s+Second\.$/) }],
      shapes: [{ orig: "e2", dest: "e4" }],
    });
  });

  it("reads shapes that other tools write differently", () => {
    const shapes = (comment: string) =>
      parseAnnotations([comment]).shapes?.map(({ brush, orig, dest }) => `${brush}:${orig}${dest ?? ""}`);

    expect(shapes("[%cal Gd2d4, Bb1c3 ]")).toEqual(["green:d2d4", "blue:b1c3"]);
    expect(shapes("[%CAL gF1C4][%Csl rE4]")).toEqual(["green:f1c4", "red:e4"]);
    expect(shapes("[%draw arrow,f1,b5,blue] [%draw full,e4,red] [%draw circle, d5, purple]")).toEqual([
      "blue:f1b5",
      "red:e4",
      "green:d5",
    ]);
    // one broken entry no longer loses the whole tag
    expect(shapes("[%cal Ge2e4,Xd1d2,Gd2d9]")).toEqual(["green:e2e4"]);
  });

  it("leaves out tags it cannot read, also from the comment text", () => {
    expect(parseAnnotations(["[%draw star,e4,red] [%draw arrow,e2,red] [%cal Xe2e4] Text"])).toEqual({
      comment: [{ type: "text", text: "Text" }],
      shapes: undefined,
    });
  });

  it("has no comment when there is only other data", () => {
    expect(parseAnnotations(["[%eval 0.3] [%clk 0:02:58]"]).comment).toBeUndefined();
    expect(parseAnnotations(undefined)).toEqual({});
  });
});

describe("getMoveBadge", () => {
  const move = (overrides: Partial<ChessMove>): ChessMove => ({
    source: "g1",
    destination: "f3",
    san: "Nf3",
    piece: { role: "knight", color: "white" },
    isCheck: false,
    isCapture: false,
    ...overrides,
  });

  it("marks the square the move landed on", () => {
    expect(getMoveBadge(move({ annotations: [14, 3] }))).toMatchObject({ orig: "f3", label: { text: "!!" } });
  });

  it("marks the king's square after castling", () => {
    const castling = { source: "e8", piece: { role: "king", color: "black" } } as const;
    expect(getMoveBadge(move({ ...castling, annotations: [1], destination: "h8", san: "O-O" }))?.orig).toBe("g8");
    expect(getMoveBadge(move({ ...castling, annotations: [1], destination: "a8", san: "O-O-O+" }))?.orig).toBe("c8");
  });

  it("leaves out moves without a quality symbol and null moves", () => {
    expect(getMoveBadge(undefined)).toBeUndefined();
    expect(getMoveBadge(move({}))).toBeUndefined();
    expect(getMoveBadge(move({ annotations: [14] }))).toBeUndefined();
    expect(getMoveBadge(move({ san: "--", annotations: [1] }))).toBeUndefined();
  });
});
