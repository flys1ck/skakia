import { db, select } from "@services/database";
import { sql } from "kysely";

export interface StudyStorage {
  id: number;
  name: string;
  lineCount: number;
  size: number;
}

export interface DatabaseStorage {
  size: number;
  studies: { size: number; items: StudyStorage[] };
  gameAnalyses: { size: number; count: number };
  otherSize: number;
}

interface TableSize {
  table_name: string;
  size_bytes: number;
}

interface StudyUsage {
  id: number;
  name: string;
  line_count: number;
  text_bytes: number;
  position_count: number;
  distinct_position_count: number;
}

const STUDY_TABLES = ["studies", "study_authors", "chapters", "lines", "positions", "chess_positions"];

// dbstat lists indexes under their own name. It leaves out free pages, so deleting data lowers the total right away,
// although the file only shrinks once it's compacted.
const tableSizesQuery = sql<TableSize>`
  select
    coalesce(sqlite_schema.tbl_name, dbstat.name) as table_name,
    cast(sum(dbstat.pgsize) as integer) as size_bytes
  from dbstat
  left join sqlite_schema on sqlite_schema.name = dbstat.name
  where dbstat.aggregate = true
  group by 1
`.compile(db);

const studyUsageQuery = sql<StudyUsage>`
  with
    study_lines as (
      select
        lines.id,
        chapters.study,
        octet_length(lines.name) + octet_length(lines.pgn) + octet_length(lines.moves) as text_bytes
      from lines
      inner join chapters on chapters.id = lines.chapter
    ),
    line_usage as (
      select study, count(*) as line_count, sum(text_bytes) as text_bytes
      from study_lines
      group by study
    ),
    position_usage as (
      select
        study_lines.study,
        count(*) as position_count,
        count(distinct positions.chess_position) as distinct_position_count
      from positions
      inner join study_lines on study_lines.id = positions.line
      group by study_lines.study
    )
  select
    studies.id,
    studies.name,
    cast(coalesce(line_usage.line_count, 0) as integer) as line_count,
    cast(coalesce(line_usage.text_bytes, 0) as integer) as text_bytes,
    cast(coalesce(position_usage.position_count, 0) as integer) as position_count,
    cast(coalesce(position_usage.distinct_position_count, 0) as integer) as distinct_position_count
  from studies
  left join line_usage on line_usage.study = studies.id
  left join position_usage on position_usage.study = studies.id
`.compile(db);

const gameAnalysisCountQuery = db
  .selectFrom("game_analyses")
  .select(({ fn }) => fn.countAll<number>().as("count"))
  .compile();

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export async function loadDatabaseStorage(): Promise<DatabaseStorage> {
  const [tableSizes, studies, [gameAnalyses]] = await Promise.all([
    select(tableSizesQuery),
    select(studyUsageQuery),
    select(gameAnalysisCountQuery),
  ]);

  const sizes = new Map(tableSizes.map((table) => [table.table_name, table.size_bytes]));
  const sizeOf = (...tables: string[]) => sum(tables.map((table) => sizes.get(table) ?? 0));

  // Splits a table between the studies by how much of its content each of them has
  function getShare(
    table: string,
    study: StudyUsage,
    content: "text_bytes" | "position_count" | "distinct_position_count"
  ) {
    const total = sum(studies.map((other) => other[content]));
    return total ? (sizeOf(table) * study[content]) / total : 0;
  }

  const size = sum([...sizes.values()]);
  const studiesSize = sizeOf(...STUDY_TABLES);
  const gameAnalysesSize = sizeOf("game_analyses");

  return {
    size,
    studies: {
      size: studiesSize,
      items: studies
        .map((study) => ({
          id: study.id,
          name: study.name,
          lineCount: study.line_count,
          size:
            getShare("lines", study, "text_bytes") +
            getShare("positions", study, "position_count") +
            getShare("chess_positions", study, "distinct_position_count"),
        }))
        .sort((a, b) => b.size - a.size || a.name.localeCompare(b.name)),
    },
    gameAnalyses: { size: gameAnalysesSize, count: gameAnalyses.count },
    otherSize: size - studiesSize - gameAnalysesSize,
  };
}
