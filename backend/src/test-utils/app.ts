import os from "node:os";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import type { FastifyInstance } from "fastify";
import type { LightMyRequestResponse } from "fastify";
import { buildApp, type AppDeps } from "../app.js";
import { loadEnv, type Env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";
import { fixedClock, type Clock } from "../lib/clock.js";
import { MemoryMailer } from "../lib/mailer/memory.js";
import { MemoryStorage } from "../lib/storage/memory.js";

export const TEST_DATABASE_URL =
  process.env.DATABASE_URL_TEST ?? "postgresql://postgres@localhost:5432/skaurum_test";

export const TEST_NOW = "2026-01-15T10:00:00.000Z";

export function testEnv(overrides: Record<string, string | undefined> = {}): Env {
  return loadEnv({
    NODE_ENV: "test",
    DATABASE_URL: TEST_DATABASE_URL,
    CORS_ORIGINS: "http://localhost:3000",
    JWT_ACCESS_SECRET: "test-access-secret-test-access-secret-0001",
    JWT_REFRESH_SECRET: "test-refresh-secret-test-refresh-secret-0002",
    CSRF_SECRET: "test-csrf-secret-test-csrf-secret-000003",
    IP_HASH_SALT: "test-ip-salt",
    REVALIDATE_SECRET: "test-revalidate-secret-test-reval-0004",
    UPLOAD_DIR: path.join(os.tmpdir(), "skaurum-test-uploads"),
    ...overrides,
  });
}

let sharedPrisma: PrismaClient | undefined;

/** One Prisma client per test file (the DB is shared, files run serially). */
export function getTestPrisma(): PrismaClient {
  sharedPrisma ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: TEST_DATABASE_URL }),
  });
  return sharedPrisma;
}

export async function disconnectTestPrisma(): Promise<void> {
  if (sharedPrisma) {
    await sharedPrisma.$disconnect();
    sharedPrisma = undefined;
  }
}

/** Empties every table (except Prisma's migration ledger). */
export async function truncateAll(prisma: PrismaClient): Promise<void> {
  const rows = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (rows.length === 0) return;
  const list = rows.map((r) => `"public"."${r.tablename}"`).join(", ");
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

export interface TestApp {
  app: FastifyInstance;
  env: Env;
  prisma: PrismaClient;
  mailer: MemoryMailer;
  storage: MemoryStorage;
  clock: Clock;
  close: () => Promise<void>;
}

export interface TestAppOverrides extends Partial<Omit<AppDeps, "env">> {
  /** Environment variable overrides merged over the test defaults. */
  env?: Record<string, string | undefined>;
  /** Skip truncating the tables (default: truncate). */
  keepData?: boolean;
}

/** Builds the app with memory mailer/storage and a frozen clock, after truncating all tables. */
export async function createTestApp(overrides: TestAppOverrides = {}): Promise<TestApp> {
  const prisma = overrides.prisma ?? getTestPrisma();
  if (!overrides.keepData && !overrides.prisma) await truncateAll(prisma);
  const env = testEnv(overrides.env);
  const mailer = (overrides.mailer as MemoryMailer | undefined) ?? new MemoryMailer();
  const storage = (overrides.storage as MemoryStorage | undefined) ?? new MemoryStorage();
  const clock = overrides.clock ?? fixedClock(TEST_NOW);
  const app = await buildApp({
    env,
    prisma,
    mailer,
    storage,
    clock,
    globalRateLimit: overrides.globalRateLimit,
    extraPlugins: overrides.extraPlugins,
  });
  await app.ready();
  return { app, env, prisma, mailer, storage, clock, close: () => app.close() };
}

export interface ErrorBody {
  error: { code: string; message: string; details?: unknown; requestId: string };
}

/** Typed access to an error envelope. */
export function errBody(res: LightMyRequestResponse): ErrorBody {
  return res.json<ErrorBody>();
}

/** Loads the approved copy, six categories and site settings into the test database. */
export async function seedTestData(prisma: PrismaClient): Promise<void> {
  const { runSeed } = await import("../../prisma/seed.js");
  await runSeed(prisma);
}
