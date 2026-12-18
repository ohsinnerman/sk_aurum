import path from "node:path";
import { describe, expect, it } from "vitest";
import { sqlitePath } from "./node.js";

describe("sqlitePath", () => {
  it("resolves file: URLs from the backend folder and keeps :memory:", () => {
    expect(sqlitePath("file:./data/dev.db")).toBe(path.resolve("data/dev.db"));
    expect(sqlitePath("file::memory:")).toBe(":memory:");
  });

  it("refuses a leftover PostgreSQL URL instead of creating a folder named after it", () => {
    expect(() => sqlitePath("postgresql://user:secret@localhost:5432/skaurum")).toThrow(
      /must be a SQLite file URL.*got "postgresql:\.\.\."/,
    );
    // The password in the old URL is never echoed.
    expect(() => sqlitePath("postgresql://user:secret@localhost:5432/skaurum")).not.toThrow(
      /secret/,
    );
  });
});
