import { describe, expect, it } from "vitest";
import { drawEvaluationGraph } from "./evaluationGraph";

function readPoints(path: string) {
  return path
    .replace(/[MZ]/g, "")
    .split("L")
    .map((point) => point.split(",").map(Number));
}

describe("drawEvaluationGraph", () => {
  it("smooths noise but keeps the jump of a marked move", () => {
    const winPercents = [50, 54, 48, 53, 50, 80, 76, 82, 78, 80];
    const { heights } = drawEvaluationGraph(winPercents, [5]);
    const exact = winPercents.map((winPercent) => 8 + (100 - winPercent) * 0.84);

    expect(heights[4]).toBeCloseTo(exact[4]);
    expect(heights[5]).toBeCloseTo(exact[5]);
    expect(Math.abs(heights[2]! - heights[1]!)).toBeLessThan(Math.abs(exact[2] - exact[1]));
  });

  it("never draws past the values it connects", () => {
    const points = readPoints(drawEvaluationGraph([50, 50, 95, 95], [2]).line);
    const heights = points.map(([, y]) => y);
    expect(Math.max(...heights)).toBeCloseTo(50);
    expect(Math.min(...heights)).toBeCloseTo(12.2);
  });

  it("splits the area where the advantage changes sides", () => {
    const { whiteArea, blackArea } = drawEvaluationGraph([80, 20], [1]);
    expect(readPoints(whiteArea).every(([, y]) => y <= 50)).toBe(true);
    expect(readPoints(blackArea).every(([, y]) => y >= 50)).toBe(true);
    expect(whiteArea).toContain("50.00,50.00");
  });

  it("draws only what is analyzed so far", () => {
    const { heights, line } = drawEvaluationGraph([undefined, undefined, 50, 20, 20], [3]);
    expect(heights.slice(0, 2)).toEqual([undefined, undefined]);
    expect(readPoints(line)[0]).toEqual([50, 50]);

    expect(drawEvaluationGraph([undefined, 60], []).line).toBe("M100.00,41.60");
    expect(drawEvaluationGraph([undefined, undefined], []).line).toBe("");
  });
});
