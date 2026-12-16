import { execFileSync } from "node:child_process";
import path from "node:path";

/** The backend folder: the API under test runs there, and its SQLite file path is relative to it. */
const BACKEND = path.resolve(__dirname, "../../../backend");

/**
 * Runs one SQL statement on the API's local SQLite database (DATABASE_URL, default file:./data/dev.db) and returns
 * the rows as text: columns joined by "|", rows by newlines (like `psql -At`). Uses the backend's own driver.
 */
export function sql(statement: string): string {
  const script = `
    const Database = require("better-sqlite3");
    const file = (process.env.DATABASE_URL || "file:./data/dev.db").replace(/^file:/, "");
    const db = new Database(file);
    const stmt = db.prepare(process.env.E2E_SQL);
    const rows = stmt.reader ? stmt.raw().all() : (stmt.run(), []);
    process.stdout.write(rows.map((r) => r.join("|")).join("\\n"));
  `;
  return execFileSync(process.execPath, ["-e", script], {
    cwd: BACKEND,
    env: { ...process.env, E2E_SQL: statement },
    encoding: "utf8",
  }).trim();
}
