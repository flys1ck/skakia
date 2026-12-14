import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import type { CompiledQuery } from "kysely";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadDatabaseStorage } from "./databaseStorage";

const sqlite = vi.hoisted(() => ({ select: (_: CompiledQuery): unknown[] => [] }));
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
  };
});

const migrationsDirectory = fileURLToPath(new URL("../../src-tauri/migrations/", import.meta.url));
let database: Database.Database;

beforeEach(() => {
  database = new Database(":memory:");
  for (const migration of readdirSync(migrationsDirectory).sort()) {
    database.exec(readFileSync(`${migrationsDirectory}/${migration}/up.sql`, "utf8"));
  }
  sqlite.select = (query) => database.prepare(query.sql).all(...query.parameters);
});

afterEach(() => database.close());

function addStudy(id: number, name: string, lineCount: number) {
  database.prepare("insert into studies (id, name) values (?, ?)").run(id, name);
  database.prepare("insert into chapters (id, study, name) values (?, ?, 'Chapter')").run(id, id);
  for (let index = 0; index < lineCount; index++) {
    const { lastInsertRowid: line } = database
      .prepare("insert into lines (name, pgn, chapter, moves) values (?, ?, ?, 'e4')")
      .run(`Line ${index}`, "x".repeat(5000), id);
    const { lastInsertRowid: position } = database
      .prepare("insert into chess_positions (position_key) values (?)")
      .run(`${id}-${index}`);
    database
      .prepare(
        "insert into positions (chess_position, line, ply, halfmove_clock, fullmove_number, san) values (?, ?, 0, 0, 1, 'e4')"
      )
      .run(position, line);
  }
}

function addGameAnalysis(gameId: string) {
  database
    .prepare(
      "insert into game_analyses (source, game_id, engine, nodes_per_position, positions) values ('lichess', ?, 'Stockfish', 1, ?)"
    )
    .run(gameId, JSON.stringify("x".repeat(20_000)));
}

describe("loadDatabaseStorage", () => {
  it("splits the whole database into studies, analyses and the rest", async () => {
    addStudy(1, "Caro-Kann", 30);
    addGameAnalysis("a");

    const storage = await loadDatabaseStorage();

    expect(storage.size).toBe(
      Number(database.pragma("page_count", { simple: true })) * Number(database.pragma("page_size", { simple: true }))
    );
    expect(storage.studies.size).toBeGreaterThan(30 * 5000);
    expect(storage.gameAnalyses.count).toBe(1);
    expect(storage.gameAnalyses.size).toBeGreaterThan(20_000);
    expect(storage.otherSize).toBeGreaterThan(0);
    expect(storage.studies.size + storage.gameAnalyses.size + storage.otherSize).toBe(storage.size);
  });

  it("sizes studies by their content, biggest first", async () => {
    addStudy(1, "Empty", 0);
    addStudy(2, "Small", 10);
    addStudy(3, "Big", 30);

    const { items, size } = (await loadDatabaseStorage()).studies;

    expect(items.map(({ name, lineCount }) => [name, lineCount])).toEqual([
      ["Big", 30],
      ["Small", 10],
      ["Empty", 0],
    ]);
    expect(items[0].size / items[1].size).toBeCloseTo(3, 1);
    expect(items[2].size).toBe(0);
    const itemsSize = items.reduce((total, study) => total + study.size, 0);
    expect(itemsSize).toBeLessThanOrEqual(size);
    expect(itemsSize).toBeGreaterThan(size * 0.8);
  });

  it("shrinks when analyses are deleted, before the file is compacted", async () => {
    for (let index = 0; index < 20; index++) addGameAnalysis(String(index));
    const before = await loadDatabaseStorage();

    database.exec("delete from game_analyses");
    const after = await loadDatabaseStorage();

    expect(after.gameAnalyses.count).toBe(0);
    expect(before.size - after.size).toBeGreaterThan(20 * 20_000);
  });

  it("works without any studies", async () => {
    const storage = await loadDatabaseStorage();
    expect(storage.studies.items).toEqual([]);
  });
});
