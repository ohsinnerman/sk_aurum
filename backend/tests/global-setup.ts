import { execFileSync } from "node:child_process";

export const DEFAULT_TEST_DB_URL = "postgresql://postgres@localhost:5432/skaurum_test";

/** Applies all migrations to the test database once, before any test file runs. */
export default function setup(): void {
  const url = process.env.DATABASE_URL_TEST ?? DEFAULT_TEST_DB_URL;
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: url },
  });
}
