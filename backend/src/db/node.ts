import { mkdirSync } from "node:fs";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client.js";

/** Local file path from a `file:` URL (relative paths resolve from the backend folder, like Prisma does). */
export function sqlitePath(url: string): string {
  if (!url.startsWith("file:")) {
    // An old PostgreSQL DATABASE_URL in backend/.env would otherwise become a folder named "postgresql:".
    throw new Error(
      `DATABASE_URL must be a SQLite file URL such as file:./data/dev.db (got "${url.split(":")[0]}:..."). Update backend/.env.`,
    );
  }
  const p = url.replace(/^file:/, "");
  return p === ":memory:" ? p : path.resolve(p);
}

/**
 * Prisma client for Node (local server, tests, CLIs) on a SQLite file: the same engine as Cloudflare D1, which the
 * Worker uses through @prisma/adapter-d1 instead.
 */
export function createNodePrisma(url: string): PrismaClient {
  const file = sqlitePath(url);
  if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: file }) });
}
