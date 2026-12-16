import type { Env } from "../config/env.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { Clock } from "../lib/clock.js";
import type { Mailer } from "../lib/mailer/types.js";
import type { StorageProvider } from "../lib/storage/types.js";

declare module "fastify" {
  interface FastifyInstance {
    env: Env;
    prisma: PrismaClient;
    mailer: Mailer;
    storage: StorageProvider;
    clock: Clock;
  }
}
