import type Database from "better-sqlite3";

/** A SQL literal for a SQLite value (TEXT is quoted with '' escaping; booleans are stored as 0/1 already). */
export function sqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  if (typeof value === "boolean") return value ? "1" : "0";
  if (Buffer.isBuffer(value)) return `X'${value.toString("hex")}'`;
  if (typeof value !== "string") throw new TypeError(`Unsupported SQLite value: ${typeof value}`);
  return `'${value.replaceAll("'", "''")}'`;
}

/** Application tables in creation order (parents before children), without SQLite's and the migration ledger. */
export function appTables(db: Database.Database): string[] {
  return db
    .prepare(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> 'd1_migrations' ORDER BY rowid`,
    )
    .all()
    .map((r) => (r as { name: string }).name);
}

/**
 * INSERT statements for every row of the given tables. `INSERT OR IGNORE` keeps rows that already exist in the
 * target (same primary key or unique value), so a dump can be applied to a database that already has content.
 */
export function dumpInserts(
  db: Database.Database,
  tables: string[] = appTables(db),
  verb: "INSERT" | "INSERT OR IGNORE" = "INSERT OR IGNORE",
): string {
  const out: string[] = [];
  for (const table of tables) {
    for (const row of db.prepare(`SELECT * FROM "${table}"`).all() as Record<string, unknown>[]) {
      const cols = Object.keys(row);
      out.push(
        `${verb} INTO "${table}" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${cols
          .map((c) => sqlLiteral(row[c]))
          .join(", ")});`,
      );
    }
  }
  return out.join("\n") + (out.length ? "\n" : "");
}
