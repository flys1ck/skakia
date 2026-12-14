import { describe, expect, it } from "vitest";
import { formatScore, toWhitesView } from "./score";

describe("toWhitesView", () => {
  it("flips the engine's score when Black is to move", () => {
    expect(toWhitesView({ centipawn: 35 }, "white")).toEqual({ centipawns: 35 });
    expect(toWhitesView({ centipawn: 35 }, "black")).toEqual({ centipawns: -35 });
    expect(toWhitesView({ mate: -3 }, "black")).toEqual({ mate: 3 });
    expect(toWhitesView({}, "white")).toBeUndefined();
  });
});

describe("formatScore", () => {
  it.each([
    [{ centipawns: 35 }, "+0.35", "white"],
    [{ centipawns: -120 }, "-1.20", "black"],
    [{ centipawns: 0 }, "0.00", undefined],
    [{ centipawns: -0 }, "0.00", undefined],
    [{ mate: 3 }, "#3", "white"],
    [{ mate: -2 }, "-#2", "black"],
    [{ winner: "black" as const }, "#", "black"],
  ])("formats %j as %s", (score, text, favoredColor) => {
    expect(formatScore(score)).toEqual({ text, favoredColor });
  });
});
