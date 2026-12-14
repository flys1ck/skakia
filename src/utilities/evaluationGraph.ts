// The graph is drawn in a 100 × 100 box, with room above and below for the marks
const MARGIN = 8;
const MIDLINE = 50;
const STEPS_PER_MOVE = 5;
const SMOOTHING_ROUNDS = 3;
const SMOOTHING_WEIGHTS = [1, 4, 6, 4, 1];

type Point = [x: number, y: number];

interface EvaluationGraph {
  // where each position sits, undefined until it is analyzed
  heights: (number | undefined)[];
  line: string;
  whiteArea: string;
  blackArea: string;
}

/**
 * Draws White's winning chances in percent. The known values must be at the end, as games are analyzed backwards.
 * `marked` holds the indexes of moves whose jump must stay exact.
 */
export function drawEvaluationGraph(winPercents: (number | undefined)[], marked: number[]): EvaluationGraph {
  const start = winPercents.findIndex((winPercent) => winPercent !== undefined);
  if (start === -1) return { heights: [], line: "", whiteArea: "", blackArea: "" };

  const known = winPercents.slice(start) as number[];
  const breaks = marked.map((index) => index - start).filter((index) => index > 0);
  const heights = smooth(
    known.map((winPercent) => MARGIN + ((100 - winPercent) * (100 - 2 * MARGIN)) / 100),
    breaks
  );
  const slopes = getSlopes(heights);
  const toX = (position: number) => ((start + position) / Math.max(winPercents.length - 1, 1)) * 100;

  const drawMove = (index: number): Point[] =>
    Array.from({ length: STEPS_PER_MOVE + 1 }, (_, step) => {
      const progress = step / STEPS_PER_MOVE;
      return [toX(index - 1 + progress), interpolate(heights, slopes, index - 1, progress)];
    });

  const points: Point[] = [[toX(0), heights[0]]];
  for (let index = 1; index < heights.length; index++) points.push(...drawMove(index).slice(1));

  return {
    heights: [...Array<undefined>(start).fill(undefined), ...heights],
    line: toPath(points),
    whiteArea: drawArea(points, Math.min),
    blackArea: drawArea(points, Math.max),
  };
}

// Averages out engine noise, but never across a marked move
function smooth(heights: number[], breaks: number[]) {
  const bounds = [0, ...[...breaks].sort((a, b) => a - b), heights.length];
  let smoothed = heights;
  for (let round = 0; round < SMOOTHING_ROUNDS; round++) {
    const previous = smoothed;
    smoothed = [...previous];
    for (let part = 1; part < bounds.length; part++) {
      const [start, end] = [bounds[part - 1], bounds[part]];
      for (let index = start + 1; index < end - 1; index++) {
        let sum = 0;
        let totalWeight = 0;
        SMOOTHING_WEIGHTS.forEach((weight, offset) => {
          const neighbor = index + offset - 2;
          if (neighbor < start || neighbor >= end) return;
          sum += weight * previous[neighbor];
          totalWeight += weight;
        });
        smoothed[index] = sum / totalWeight;
      }
    }
  }
  return smoothed;
}

// Monotone cubic interpolation: the curve never swings past the values it connects
function getSlopes(heights: number[]) {
  return heights.map((height, index) => {
    const before = index > 0 ? height - heights[index - 1] : undefined;
    const after = index < heights.length - 1 ? heights[index + 1] - height : undefined;
    if (before === undefined || after === undefined) return before ?? after ?? 0;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
}

function interpolate(heights: number[], slopes: number[], index: number, t: number) {
  return (
    (2 * t ** 3 - 3 * t ** 2 + 1) * heights[index] +
    (t ** 3 - 2 * t ** 2 + t) * slopes[index] +
    (3 * t ** 2 - 2 * t ** 3) * heights[index + 1] +
    (t ** 3 - t ** 2) * slopes[index + 1]
  );
}

// The area between the line and the midline, on the side that `clamp` keeps
function drawArea(points: Point[], clamp: (a: number, b: number) => number) {
  const outline: Point[] = [];
  points.forEach(([x, y], index) => {
    const [previousX, previousY] = points[index - 1] ?? [x, y];
    if ((previousY - MIDLINE) * (y - MIDLINE) < 0) {
      outline.push([previousX + ((x - previousX) * (MIDLINE - previousY)) / (y - previousY), MIDLINE]);
    }
    outline.push([x, clamp(y, MIDLINE)]);
  });
  return `${toPath([[points[0][0], MIDLINE], ...outline, [points[points.length - 1][0], MIDLINE]])}Z`;
}

function toPath(points: Point[]) {
  return `M${points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join("L")}`;
}
