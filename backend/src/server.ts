import { buildApp } from "./app.js";
import { createNodePrisma } from "./db-node.js";
import { EnvError, loadEnv } from "./config/env.js";
import { startRetentionSchedule } from "./jobs/retention.js";

// Local development convenience: load backend/.env when present. Real deployments use real env.
try {
  process.loadEnvFile(".env");
} catch {
  // No .env file.
}

let env;
try {
  env = loadEnv();
} catch (err) {
  if (err instanceof EnvError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}

const app = await buildApp({ env, prisma: createNodePrisma(env.DATABASE_URL), ownsPrisma: true });

const shutdown = async (signal: string) => {
  app.log.info({ signal }, "shutting down");
  try {
    await app.close();
    process.exit(0);
  } catch (err) {
    app.log.error({ err }, "error during shutdown");
    process.exit(1);
  }
};
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ port: env.PORT, host: env.HOST });
  startRetentionSchedule(app);
} catch (err) {
  app.log.error({ err }, "failed to start");
  process.exit(1);
}
