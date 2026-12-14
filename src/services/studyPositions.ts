import { db, select, selectFirst } from "@services/database";

const LINE_LIMIT = 10;

export type StudyLineWithPosition = Awaited<ReturnType<typeof loadStudiesWithPosition>>["lines"][number];

/**
 * What the studies play from a position, and the first lines that reach it.
 */
export async function loadStudiesWithPosition(positionKey: string) {
  const positionsWithKey = db
    .selectFrom("positions")
    .innerJoin("chess_positions", "chess_positions.id", "positions.chess_position")
    .where("chess_positions.position_key", "=", positionKey);

  const movesQuery = positionsWithKey
    .select(({ fn }) => ["source", "destination", "san", fn.count<number>("line").distinct().as("line_count")])
    .groupBy(["source", "destination", "san"])
    .orderBy("line_count", "desc")
    .compile();
  const lineTotalQuery = positionsWithKey.select(({ fn }) => fn.count<number>("line").distinct().as("total")).compile();
  const linesQuery = positionsWithKey
    .innerJoin("lines", "lines.id", "positions.line")
    .innerJoin("chapters", "chapters.id", "lines.chapter")
    .innerJoin("studies", "studies.id", "chapters.study")
    .select([
      "positions.source",
      "positions.destination",
      "chess_positions.position_key",
      "studies.id as study_id",
      "studies.name as study_name",
      "chapters.id as chapter_id",
      "chapters.name as chapter_name",
      "lines.id as line_id",
      "lines.name as line_name",
    ])
    // A line can play several moves from this position once its sidelines are indexed
    .groupBy("lines.id")
    .orderBy("studies.name")
    .orderBy("chapters.id")
    .orderBy("lines.id")
    .limit(LINE_LIMIT)
    .compile();

  const [moves, lineTotal, lines] = await Promise.all([
    select(movesQuery),
    selectFirst(lineTotalQuery),
    select(linesQuery),
  ]);
  return { moves, lines, lineTotal: lineTotal?.total ?? 0 };
}

/**
 * The moves that the studies play from any of the positions.
 */
export async function loadStudiedMoves(positionKeys: string[]) {
  const movesQuery = db
    .selectFrom("positions")
    .innerJoin("chess_positions", "chess_positions.id", "positions.chess_position")
    .where("chess_positions.position_key", "in", positionKeys)
    .select(({ fn }) => ["position_key", "san", fn.count<number>("line").distinct().as("line_count")])
    .groupBy(["position_key", "san"])
    .orderBy("line_count", "desc")
    .compile();
  const anyLineQuery = db.selectFrom("lines").select("id").limit(1).compile();

  const [moves, anyLine] = await Promise.all([select(movesQuery), selectFirst(anyLineQuery)]);
  return { moves, hasStudies: anyLine !== undefined };
}
