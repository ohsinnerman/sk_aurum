import { defineConfig } from "prisma/config";

// Prisma 7 no longer reads .env on its own. Load it when present (Node 22.10+).
try {
  process.loadEnvFile(".env");
} catch {
  // No .env file: rely on the real environment.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  // Migrations are plain SQL files in migrations/ (the D1 format, applied by wrangler in production and by
  // src/db/migrate.ts locally); Prisma's own migrate history is not used.
  migrations: { seed: "tsx prisma/seed.ts" },
  datasource: {
    // Local SQLite file (used by `prisma studio` and `db:diff`).
    url: process.env.DATABASE_URL ?? "file:./data/dev.db",
  },
});
