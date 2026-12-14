import { invalidateStudyQueries } from "@modules/queryClient";
import { db, execute, select, selectFirst } from "@services/database";
import { loadStudyAuthors, saveStudyAuthors } from "@services/studyAuthors";
import type { StudyAuthor } from "@utilities/studyAuthors";
import { sql } from "kysely";

export interface EditableStudy {
  name: string;
  authors: StudyAuthor[];
}

export interface StudySummary {
  id: number;
  name: string;
  authors: StudyAuthor[];
  chapterCount: number;
  lineCount: number;
  side?: "white" | "black" | "both";
}

export async function loadStudies(): Promise<StudySummary[]> {
  const query = db
    .selectFrom("studies")
    .leftJoin("chapters", "chapters.study", "studies.id")
    .leftJoin("lines", "lines.chapter", "chapters.id")
    .select(({ fn }) => [
      "studies.id",
      "studies.name",
      fn.count<number>("chapters.id").distinct().as("chapter_count"),
      fn.count<number>("lines.id").as("line_count"),
      sql<number>`count(case when lines.orientation = 'white' then 1 end)`.as("white_line_count"),
      sql<number>`count(case when lines.orientation = 'black' then 1 end)`.as("black_line_count"),
    ])
    .groupBy("studies.id")
    .orderBy("studies.created_at")
    .orderBy("studies.id")
    .compile();
  const [rows, authorsByStudy] = await Promise.all([select(query), loadStudyAuthors()]);

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    authors: authorsByStudy.get(row.id) ?? [],
    chapterCount: row.chapter_count,
    lineCount: row.line_count,
    side: getStudySide(row.white_line_count, row.black_line_count),
  }));
}

function getStudySide(whiteLines: number, blackLines: number): StudySummary["side"] {
  if (whiteLines && blackLines) return "both";
  if (whiteLines) return "white";
  if (blackLines) return "black";
  return undefined;
}

export async function loadStudy(studyId: number) {
  return await selectFirst(db.selectFrom("studies").select(["id", "name"]).where("id", "=", studyId).compile());
}

export async function isStudyNameTaken(name: string, exceptStudyId?: number) {
  let query = db.selectFrom("studies").select("id").where("name", "=", name);
  if (exceptStudyId !== undefined) query = query.where("id", "!=", exceptStudyId);
  return (await selectFirst(query.compile())) !== undefined;
}

export async function updateStudy(studyId: number, { name, authors }: EditableStudy) {
  await execute(db.updateTable("studies").set({ name }).where("id", "=", studyId).compile());
  invalidateStudyQueries();
  await saveStudyAuthors(studyId, authors);
}

export async function deleteStudy(studyId: number) {
  await execute(db.deleteFrom("studies").where("id", "=", studyId).compile());
  invalidateStudyQueries();
}

export async function loadChapters(studyId: number) {
  const query = db
    .selectFrom("chapters")
    .leftJoin("lines", "lines.chapter", "chapters.id")
    .select(({ fn }) => ["chapters.id", "chapters.name", fn.count<number>("lines.id").as("line_count")])
    .where("chapters.study", "=", studyId)
    .groupBy("chapters.id")
    .orderBy("chapters.id")
    .compile();
  return await select(query);
}

export async function loadChapter(chapterId: number) {
  const query = db
    .selectFrom("chapters")
    .innerJoin("studies", "studies.id", "chapters.study")
    .select(["chapters.id", "chapters.name", "studies.id as study_id", "studies.name as study_name"])
    .where("chapters.id", "=", chapterId)
    .compile();
  return await selectFirst(query);
}

export async function isChapterNameTaken(studyId: number, name: string, exceptChapterId: number) {
  const query = db
    .selectFrom("chapters")
    .select("id")
    .where("study", "=", studyId)
    .where("name", "=", name)
    .where("id", "!=", exceptChapterId)
    .compile();
  return (await selectFirst(query)) !== undefined;
}

export async function renameChapter(chapterId: number, name: string) {
  await execute(db.updateTable("chapters").set({ name }).where("id", "=", chapterId).compile());
  invalidateStudyQueries();
}

export async function loadLines(chapterId: number) {
  const query = db.selectFrom("lines").select(["id", "name"]).where("chapter", "=", chapterId).orderBy("id").compile();
  return await select(query);
}

export async function loadLine(lineId: number) {
  const query = db
    .selectFrom("lines")
    .innerJoin("chapters", "chapters.id", "lines.chapter")
    .innerJoin("studies", "studies.id", "chapters.study")
    .select([
      "lines.id",
      "lines.name",
      "lines.pgn",
      "lines.orientation",
      "studies.id as study_id",
      "studies.name as study_name",
      "chapters.id as chapter_id",
      "chapters.name as chapter_name",
    ])
    .where("lines.id", "=", lineId)
    .compile();
  return await selectFirst(query);
}

export async function loadFirstLineOfStudy(studyId: number) {
  const query = db
    .selectFrom("lines")
    .innerJoin("chapters", "chapters.id", "lines.chapter")
    .select(["lines.id", "lines.chapter"])
    .where("chapters.study", "=", studyId)
    .orderBy("chapters.id")
    .orderBy("lines.id")
    .limit(1)
    .compile();
  return await selectFirst(query);
}

export async function loadOuterLineOfChapter(chapterId: number, end: "first" | "last") {
  const query = db
    .selectFrom("lines")
    .select("id")
    .where("chapter", "=", chapterId)
    .orderBy("id", end === "first" ? "asc" : "desc")
    .limit(1)
    .compile();
  return await selectFirst(query);
}

/**
 * Names of the lines in each chapter, by chapter name. Chapters without lines are included.
 */
export async function loadLineNamesByChapter(studyId: number) {
  const query = db
    .selectFrom("chapters")
    .leftJoin("lines", "lines.chapter", "chapters.id")
    .select(["chapters.name as chapterName", "lines.name as lineName"])
    .where("chapters.study", "=", studyId)
    .compile();

  const lineNamesByChapter = new Map<string, Set<string>>();
  for (const { chapterName, lineName } of await select(query)) {
    const lineNames = lineNamesByChapter.get(chapterName) ?? new Set();
    if (lineName !== null) lineNames.add(lineName);
    lineNamesByChapter.set(chapterName, lineNames);
  }
  return lineNamesByChapter;
}
