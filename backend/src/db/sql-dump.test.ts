import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { applyMigrations } from "./migrate.js";
import { appTables, dumpInserts, sqlLiteral } from "./sql-dump.js";

describe("sqlLiteral", () => {
  it("quotes text safely and writes other types as SQL", () => {
    expect(sqlLiteral("it's")).toBe("'it''s'");
    expect(sqlLiteral("'); DROP TABLE x; --")).toBe("'''); DROP TABLE x; --'");
    expect(sqlLiteral(null)).toBe("NULL");
    expect(sqlLiteral(42)).toBe("42");
    expect(sqlLiteral(true)).toBe("1");
    expect(sqlLiteral(Buffer.from([1, 255]))).toBe("X'01ff'");
  });
});

describe("dumpInserts", () => {
  it("round-trips rows into another database, keeping rows that already exist", () => {
    const src = new Database(":memory:");
    applyMigrations(src);
    src
      .prepare(
        `INSERT INTO "Category" (id, slug, name, description, iconKey, updatedAt) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run("c1", "gold", "Gold's best", "A 'quoted' line", "gem", "2026-01-01T00:00:00.000+00:00");
    expect(appTables(src)[0]).toBe("AdminUser");
    expect(appTables(src)).not.toContain("d1_migrations");

    const dst = new Database(":memory:");
    applyMigrations(dst);
    dst
      .prepare(
        `INSERT INTO "Category" (id, slug, name, description, iconKey, updatedAt) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run("other", "gold", "Edited by the owner", "kept", "gem", "2026-02-01T00:00:00.000+00:00");
    dst.exec(dumpInserts(src));
    expect(dst.prepare(`SELECT name FROM "Category"`).all()).toEqual([
      { name: "Edited by the owner" },
    ]);

    const fresh = new Database(":memory:");
    applyMigrations(fresh);
    fresh.exec(dumpInserts(src));
    expect(fresh.prepare(`SELECT name, description FROM "Category"`).get()).toEqual({
      name: "Gold's best",
      description: "A 'quoted' line",
    });
  });
});
