// pnpm --filter backend openapi:export : writes backend/openapi.json (no database needed).
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildApp } from "../app.js";
import { createNodePrisma } from "../db-node.js";
import { loadEnv } from "../config/env.js";

const env = loadEnv({
  NODE_ENV: "test",
  LOG_LEVEL: "silent",
  DATABASE_URL: "postgresql://postgres@localhost:5432/unused",
  JWT_ACCESS_SECRET: "openapi-export-access-secret-0000000001",
  JWT_REFRESH_SECRET: "openapi-export-refresh-secret-000000002",
  CSRF_SECRET: "openapi-export-csrf-secret-00000000003",
  IP_HASH_SALT: "openapi-export-salt",
  REVALIDATE_SECRET: "openapi-export-revalidate-0000000004",
  UPLOAD_DIR: "./.openapi-export-uploads",
  STORAGE_PROVIDER: "cloudinary",
  CLOUDINARY_CLOUD_NAME: "x",
  CLOUDINARY_API_KEY: "x",
  CLOUDINARY_API_SECRET: "x",
});

// The app is built but never listens or queries: Prisma connects lazily.
const app = await buildApp({ env, prisma: createNodePrisma(env.DATABASE_URL), ownsPrisma: true });
await app.ready();
const spec = app.swagger();
await app.close();

const out = fileURLToPath(new URL("../../openapi.json", import.meta.url));
writeFileSync(out, `${JSON.stringify(spec, null, 2)}\n`);
console.log(`Wrote ${out}`);
