// Applies migrations/*.sql to the local SQLite database (DATABASE_URL, default file:./data/dev.db).
//   pnpm --filter backend db:migrate
// Production (D1): pnpm --filter backend d1:migrate (wrangler d1 migrations apply --remote).
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { applyMigrations } from "../db/migrate.js";
import { sqlitePath } from "../db/node.js";

try {
  process.loadEnvFile(".env");
} catch {
  // No .env file.
}

const file = sqlitePath(process.env.DATABASE_URL ?? "file:./data/dev.db");
if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
const db = new Database(file);
const applied = applyMigrations(db);
db.close();
console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Database is up to date.");
