import { rmSync } from "node:fs";
import Database from "better-sqlite3";
import { applyMigrations } from "../src/db/migrate.js";
import { sqlitePath } from "../src/db/node.js";
import { TEST_DATABASE_URL } from "../src/test-utils/app.js";

/** Recreates the test database from migrations/*.sql once, before any test file runs. */
export default function setup(): void {
  const file = sqlitePath(TEST_DATABASE_URL);
  for (const suffix of ["", "-wal", "-shm", "-journal"]) rmSync(file + suffix, { force: true });
  const db = new Database(file);
  applyMigrations(db);
  db.close();
}
