// Writes the next D1 migration after a change to prisma/schema.prisma:
//   pnpm --filter backend db:diff add_product_badge      ->  migrations/0002_add_product_badge.sql
// It compares the schema with a scratch database built from the existing migrations, so the local dev database
// is not touched. Review the SQL, then apply it: db:migrate (local file), d1:migrate:local, d1:migrate (deployed).
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { applyMigrations, MIGRATIONS_DIR, migrationFiles } from "../db/migrate.js";

const name = (process.argv[2] ?? "")
  .toLowerCase()
  .replaceAll(/[^a-z0-9]+/g, "_")
  .replaceAll(/^_|_$/g, "");
if (!name) {
  console.error("Usage: pnpm --filter backend db:diff <short_name>");
  process.exit(2);
}

const dir = mkdtempSync(path.join(os.tmpdir(), "skaurum-diff-"));
try {
  const file = path.join(dir, "current.db");
  const db = new Database(file);
  applyMigrations(db);
  db.close();
  const sql = execFileSync(
    process.execPath,
    [
      path.resolve("node_modules/prisma/build/index.js"),
      "migrate",
      "diff",
      "--from-config-datasource",
      "--to-schema",
      "prisma/schema.prisma",
      "--script",
    ],
    { env: { ...process.env, DATABASE_URL: `file:${file}` }, encoding: "utf8" },
  );
  if (!/\b(CREATE|ALTER|DROP|INSERT|PRAGMA)\b/i.test(sql)) {
    console.log("No schema changes: nothing to write.");
  } else {
    const next = String(migrationFiles().length + 1).padStart(4, "0");
    const out = path.join(MIGRATIONS_DIR, `${next}_${name}.sql`);
    writeFileSync(out, sql);
    console.log(`Wrote ${path.relative(process.cwd(), out)}. Review it before applying.`);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
