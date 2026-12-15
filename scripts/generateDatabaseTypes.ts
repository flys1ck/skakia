/* oxlint-disable no-console */
// Applies the Diesel migrations to an empty database and generates src/database.d.ts from it, so the
// types never depend on the state of someone's local database. CI checks that the committed file matches.
import { Database } from "bun:sqlite";
import { spawnSync } from "child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const MIGRATIONS_DIRECTORY = "src-tauri/migrations";
const OUTPUT_FILE = "src/database.d.ts";

function main(): number {
  const workDirectory = mkdtempSync(join(tmpdir(), "skakia-types-"));
  try {
    const databasePath = join(workDirectory, "db.sqlite");
    const database = new Database(databasePath);
    // Diesel runs migrations in the order of their timestamped folder names.
    for (const migration of readdirSync(MIGRATIONS_DIRECTORY).sort()) {
      database.run(readFileSync(join(MIGRATIONS_DIRECTORY, migration, "up.sql"), "utf8"));
    }
    database.close();

    const codegen = spawnSync(
      "bun",
      ["run", "kysely-codegen", "--dialect", "sqlite", "--exclude-pattern", "__*", "--out-file", OUTPUT_FILE],
      { stdio: "inherit", env: { ...process.env, DATABASE_URL: databasePath } }
    );
    return codegen.status ?? 1;
  } finally {
    rmSync(workDirectory, { recursive: true, force: true });
  }
}

if (import.meta.main) process.exit(main());
