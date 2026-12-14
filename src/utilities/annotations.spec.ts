import type { ChessMove } from "@composables/useGameTree";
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
