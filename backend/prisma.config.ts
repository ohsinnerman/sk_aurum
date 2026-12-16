import { defineConfig } from "prisma/config";

// Prisma 7 no longer reads .env on its own. Load it when present (Node 22.10+).
try {
  process.loadEnvFile(".env");
} catch {
  // No .env file: rely on the real environment.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: {
    // The fallback keeps `prisma generate` working on a fresh clone without a database.
    // Migrations need a direct (non-pooled) connection: prefer DIRECT_DATABASE_URL for the CLI.
    // The runtime server reads DATABASE_URL (pooled) and never this file.
    url:
      process.env.DIRECT_DATABASE_URL ||
      process.env.DATABASE_URL ||
      "postgresql://postgres:postgres@localhost:5432/skaurum",
  },
});
