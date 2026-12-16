import type { Env } from "../config/env.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { Clock } from "../lib/clock.js";
import type { ResponseCache } from "../lib/cache.js";
import type { Mailer } from "../lib/mailer/types.js";
import type { StorageProvider } from "../lib/storage/types.js";
import type { ImageProcessor } from "../modules/media/media.sniff.js";

/** The authenticated admin attached to a request by `requireAuth`. */
export interface AdminPrincipal {
  id: string;
  email: string;
  role: "OWNER" | "EDITOR";
  /** Session id: the refresh-token family. CSRF tokens are bound to it. */
  sid: string;
}

declare module "fastify" {
  interface FastifyInstance {
    env: Env;
    prisma: PrismaClient;
    mailer: Mailer;
    storage: StorageProvider;
    clock: Clock;
    /** In-memory LRU for public GETs. Admin writes call `cache.clear()`. */
    cache: ResponseCache;
    /** Upload image pipeline (sharp on Node, pure JS on Workers). */
    processImage: ImageProcessor;
  }
  interface FastifyRequest {
    admin: AdminPrincipal | null;
  }
}
