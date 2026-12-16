// Content and admin accounts for the Cloudflare D1 database. Your computer cannot open D1 directly, so each command
// runs the normal code against a temporary SQLite file, turns the result into SQL and has wrangler apply it.
//
//   pnpm --filter backend d1:seed               starter content (categories, page text, settings); keeps existing rows
//   pnpm --filter backend d1:admin              create the OWNER account (asks for email and password)
//   pnpm --filter backend d1:admin:reset        new password for an existing account; signs out its sessions
//
// Add --local to target the local D1 used by `wrangler dev` instead of the deployed one. Tables must exist first:
// pnpm --filter backend d1:migrate (or d1:migrate:local).
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { runSeed } from "../../prisma/seed.js";
import { applyMigrations } from "../db/migrate.js";
import { createNodePrisma } from "../db/node.js";
import { dumpInserts, sqlLiteral } from "../db/sql-dump.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import { AdminAccountError, createAdminAccount } from "../lib/admin-account.js";
import { askCredentials } from "./prompt.js";

/** The D1 binding name in wrangler.jsonc; wrangler accepts it in place of the database name. */
const D1 = "DB";

const [command] = process.argv.slice(2);
const target = process.argv.includes("--local") ? "--local" : "--remote";

/** A migrated, empty SQLite file in a temporary folder; removed by `done()`. */
function scratchDatabase() {
  const dir = mkdtempSync(path.join(os.tmpdir(), "skaurum-d1-"));
  const file = path.join(dir, "scratch.db");
  const db = new Database(file);
  applyMigrations(db);
  db.close();
  return { dir, file, done: () => rmSync(dir, { recursive: true, force: true }) };
}

async function withPrisma<T>(file: string, fn: (prisma: PrismaClient) => Promise<T>): Promise<T> {
  const prisma = createNodePrisma(`file:${file}`);
  try {
    return await fn(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

/** Applies `sql` with `wrangler d1 execute`. The SQL file can hold a password hash, so it never outlives the run. */
function execute(dir: string, sql: string): void {
  const file = path.join(dir, "apply.sql");
  writeFileSync(file, sql, { mode: 0o600 });
  const pkg = createRequire(import.meta.url).resolve("wrangler/package.json");
  const wrangler = path.join(path.dirname(pkg), "bin", "wrangler.js");
  const res = spawnSync(
    process.execPath,
    [wrangler, "d1", "execute", D1, target, "--yes", "--file", file],
    {
      stdio: "inherit",
    },
  );
  if (res.status !== 0) throw new Error("wrangler d1 execute failed (see above)");
}

const isoNow = () => new Date().toISOString().replace("Z", "+00:00");

async function seed(): Promise<void> {
  const scratch = scratchDatabase();
  try {
    await withPrisma(scratch.file, (prisma) => runSeed(prisma));
    const db = new Database(scratch.file, { readonly: true });
    const sql = dumpInserts(db);
    db.close();
    execute(scratch.dir, sql);
    console.log(
      `Seeded ${target === "--local" ? "the local" : "the deployed"} D1 database (existing rows kept).`,
    );
  } finally {
    scratch.done();
  }
}

async function admin(reset: boolean): Promise<void> {
  const { email, password } = await askCredentials();
  const scratch = scratchDatabase();
  try {
    // Same validation and hashing as the Node CLI: create the account in the scratch database, then copy it.
    await withPrisma(scratch.file, (prisma) => createAdminAccount(prisma, { email, password }));
    const db = new Database(scratch.file, { readonly: true });
    const user = db.prepare(`SELECT email, passwordHash FROM "AdminUser"`).get() as {
      email: string;
      passwordHash: string;
    };
    const sql = reset
      ? [
          `UPDATE "AdminUser" SET "passwordHash" = ${sqlLiteral(user.passwordHash)}, "failedAttempts" = 0,`,
          `  "lockedUntil" = NULL, "updatedAt" = ${sqlLiteral(isoNow())} WHERE "email" = ${sqlLiteral(user.email)};`,
          `UPDATE "RefreshToken" SET "revokedAt" = ${sqlLiteral(isoNow())} WHERE "revokedAt" IS NULL`,
          `  AND "userId" IN (SELECT "id" FROM "AdminUser" WHERE "email" = ${sqlLiteral(user.email)});`,
          "",
        ].join("\n")
      : dumpInserts(db, ["AdminUser"], "INSERT");
    db.close();
    execute(scratch.dir, sql);
    console.log(
      reset
        ? `Password reset for ${user.email} if that account exists (wrangler shows "rows written": 0 if not).`
        : `Created OWNER account for ${user.email}. (A "UNIQUE constraint failed" error above means it already existed: use d1:admin:reset.)`,
    );
  } finally {
    scratch.done();
  }
}

const run: Record<string, () => Promise<void>> = {
  seed,
  admin: () => admin(false),
  "admin-reset": () => admin(true),
};

const fn = command ? run[command] : undefined;
if (!fn) {
  console.error("Usage: tsx src/cli/d1.ts <seed|admin|admin-reset> [--local]");
  process.exit(2);
}
fn().catch((err: unknown) => {
  console.error(err instanceof AdminAccountError || err instanceof Error ? err.message : err);
  process.exit(1);
});
