import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import queryClient, { STUDIES_QUERY_KEY } from "@modules/queryClient";
import Database from "better-sqlite3";
import type { CompiledQuery } from "kysely";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteStudy,
  isChapterNameTaken,
  isStudyNameTaken,
  loadChapters,
  loadFirstLineOfStudy,
  loadLineNamesByChapter,
  loadOuterLineOfChapter,
  loadStudies,
  renameChapter,
  updateStudy,
} from "./studies";
import { loadStudiedMoves, loadStudiesWithPosition } from "./studyPositions";

const sqlite = vi.hoisted(() => ({
  select: (_: CompiledQuery): unknown[] => [],
  execute: (_: CompiledQuery): unknown => undefined,
}));
vi.mock("@services/database", async () => {
  const { DummyDriver, Kysely, SqliteAdapter, SqliteIntrospector, SqliteQueryCompiler } = await import("kysely");
  return {
    db: new Kysely({
      dialect: {
        createAdapter: () => new SqliteAdapter(),
        createDriver: () => new DummyDriver(),
        createIntrospector: (db) => new SqliteIntrospector(db),
        createQueryCompiler: () => new SqliteQueryCompiler(),
      },
    }),
    select: async (query: CompiledQuery) => sqlite.select(query),
    selectFirst: async (query: CompiledQuery) => sqlite.select(query)[0],
    execute: async (query: CompiledQuery) => sqlite.execute(query),
  };
});

const migrationsDirectory = fileURLToPath(new URL("../../src-tauri/migrations/", import.meta.url));
const EXPLORER_QUERY = [STUDIES_QUERY_KEY, "explorer", "start"];
let database: Database.Database;

beforeEach(() => {
  database = new Database(":memory:");
  for (const migration of readdirSync(migrationsDirectory).sort()) {
    database.exec(readFileSync(`${migrationsDirectory}/${migration}/up.sql`, "utf8"));
  }
  database.pragma("foreign_keys = ON");
  database.exec(`
    insert into studies (id, name) values (1, 'Caro-Kann'), (2, 'Empty');
    insert into chapters (id, study, name) values (10, 1, 'No lines'), (11, 1, 'Advance'), (12, 1, 'Exchange');
    insert into lines (id, chapter, name, pgn, moves, orientation) values
      (100, 11, 'Short', '', 'e4', 'black'),
      (101, 11, 'Tal', '', 'e4', 'black'),
      (102, 12, 'Main', '', 'd4', 'white');
    insert into chess_positions (id, position_key) values (1, 'start');
    insert into positions (chess_position, line, ply, halfmove_clock, fullmove_number, san) values
      (1, 100, 0, 0, 1, 'e4'), (1, 101, 0, 0, 1, 'e4'), (1, 102, 0, 0, 1, 'd4');
  `);
  sqlite.select = (query) => database.prepare(query.sql).all(...query.parameters);
  sqlite.execute = (query) => database.prepare(query.sql).run(...query.parameters);
  queryClient.setQueryData(EXPLORER_QUERY, "loaded before the change");
});

afterEach(() => {
  database.close();
  queryClient.clear();
});

describe("changes to studies", () => {
  it.each([
    { change: "deleting a study", run: () => deleteStudy(1) },
    { change: "updating a study", run: () => updateStudy(1, { name: "Slav", authors: [] }) },
    { change: "renaming a chapter", run: () => renameChapter(11, "Advance Variation") },
  ])("make the Explorer load again after $change", async ({ run }) => {
    expect(queryClient.getQueryState(EXPLORER_QUERY)?.isInvalidated).toBe(false);

    await run();

    expect(queryClient.getQueryState(EXPLORER_QUERY)?.isInvalidated).toBe(true);
  });

  it("saves the name and the authors of a study", async () => {
    await updateStudy(1, { name: "Slav", authors: [{ name: "Anna Muzychuk", title: "GM" }] });

    expect((await loadStudies())[0]).toMatchObject({
      name: "Slav",
      authors: [{ name: "Anna Muzychuk", title: "GM" }],
    });
  });

  it("only deletes the given study", async () => {
    await deleteStudy(1);

    expect((await loadStudies()).map(({ id }) => id)).toEqual([2]);
  });
});

describe("loading studies", () => {
  it("summarizes the chapters and lines of each study", async () => {
    expect(await loadStudies()).toEqual([
      { id: 1, name: "Caro-Kann", authors: [], chapterCount: 3, lineCount: 3, side: "both" },
      { id: 2, name: "Empty", authors: [], chapterCount: 0, lineCount: 0, side: undefined },
    ]);
    expect((await loadChapters(1)).map(({ id, line_count }) => [id, line_count])).toEqual([
      [10, 0],
      [11, 2],
      [12, 1],
    ]);
  });

  it("finds the first and last lines, skipping chapters without any", async () => {
    expect(await loadFirstLineOfStudy(1)).toEqual({ id: 100, chapter: 11 });
    expect(await loadFirstLineOfStudy(2)).toBeUndefined();
    expect(await loadOuterLineOfChapter(11, "first")).toEqual({ id: 100 });
    expect(await loadOuterLineOfChapter(11, "last")).toEqual({ id: 101 });
  });

  it("lists line names by chapter, including chapters without lines", async () => {
    expect(await loadLineNamesByChapter(1)).toEqual(
      new Map([
        ["No lines", new Set()],
        ["Advance", new Set(["Short", "Tal"])],
        ["Exchange", new Set(["Main"])],
      ])
    );
  });

  it("finds the moves and lines that reach a position", async () => {
    const { moves, lines, lineTotal } = await loadStudiesWithPosition("start");

    expect(moves.map(({ san, line_count }) => [san, line_count])).toEqual([
      ["e4", 2],
      ["d4", 1],
    ]);
    expect(lines.map(({ line_id }) => line_id)).toEqual([100, 101, 102]);
    expect(lineTotal).toBe(3);
    expect(await loadStudiedMoves(["unknown"])).toEqual({ moves: [], hasStudies: true });
  });
});

describe("taken names", () => {
  it("doesn't count the study's own name", async () => {
    expect(await isStudyNameTaken("Empty")).toBe(true);
    expect(await isStudyNameTaken("Empty", 1)).toBe(true);
    expect(await isStudyNameTaken("Empty", 2)).toBe(false);
  });

  it("only compares chapters of the same study", async () => {
    expect(await isChapterNameTaken(1, "Exchange", 11)).toBe(true);
    expect(await isChapterNameTaken(1, "Advance", 11)).toBe(false);
    expect(await isChapterNameTaken(2, "Exchange", 11)).toBe(false);
  });
});
