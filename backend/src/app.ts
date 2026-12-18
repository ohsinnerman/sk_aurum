import cookie from "@fastify/cookie";
import Fastify, { type FastifyInstance, type FastifyPluginAsync } from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { fastifyTrustProxy, type Env } from "./config/env.js";
import type { PrismaClient } from "./generated/prisma/client.js";
import { ResponseCache } from "./lib/cache.js";
import { systemClock, type Clock } from "./lib/clock.js";
import { buildLoggerOptions } from "./lib/logger.js";
import { createMailer, type Mailer } from "./lib/mailer/index.js";
import { createStorage, type StorageProvider } from "./lib/storage/index.js";
import { processImage, type ImageProcessor } from "./modules/media/media.image.js";
import { dbPlugin } from "./plugins/db.js";
import { errorHandlerPlugin } from "./plugins/error-handler.js";
import { rateLimitPlugin, type LimitSpec } from "./plugins/rate-limit.js";
import { genReqId, requestIdPlugin } from "./plugins/request-id.js";
import { securityPlugin } from "./plugins/security.js";
import { swaggerPlugin } from "./plugins/swagger.js";
import { uploadsPlugin } from "./plugins/uploads.js";
import { API_PREFIX, apiV1 } from "./routes.js";
import "./types/fastify.js";

export interface AppDeps {
  env: Env;
  /** Created by the entry point: Node (src/db/node.ts) or the Cloudflare Worker (prisma-workers client). */
  prisma: PrismaClient;
  /** Disconnect `prisma` when the app closes. */
  ownsPrisma?: boolean;
  /** Upload pipeline. Default: sharp (Node). The Worker passes the pure-JS one. */
  processImage?: ImageProcessor;
  mailer?: Mailer;
  storage?: StorageProvider;
  clock?: Clock;
  /** Override the global rate limit (tests). */
  globalRateLimit?: LimitSpec;
  /** Serve the OpenAPI docs at /docs (default true). The Cloudflare Worker turns this off. */
  apiDocs?: boolean;
  /** Extra plugins registered after the API routes. Test seam: never used in production. */
  extraPlugins?: FastifyPluginAsync[];
}

export const BODY_LIMIT_BYTES = 1024 * 1024;

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const { env } = deps;
  const app = Fastify({
    logger: buildLoggerOptions(env),
    genReqId,
    requestIdHeader: false,
    bodyLimit: BODY_LIMIT_BYTES,
    trustProxy: fastifyTrustProxy(env.TRUST_PROXY),
  }).withTypeProvider<ZodTypeProvider>();
  if (env.TRUST_PROXY === true) {
    app.log.warn(
      "TRUST_PROXY=true trusts every X-Forwarded-For entry; use a hop count (TRUST_PROXY=1) instead",
    );
  }

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Injected dependencies, swappable in tests.
  app.decorate("env", env);
  app.decorate("clock", deps.clock ?? systemClock);
  app.decorate("mailer", deps.mailer ?? createMailer(env, app.log));
  app.decorate("storage", deps.storage ?? createStorage(env));
  app.decorate("cache", new ResponseCache());
  app.decorate("processImage", deps.processImage ?? processImage);
  app.decorateRequest("admin", null);

  await app.register(requestIdPlugin);
  await app.register(errorHandlerPlugin({ exposeInternals: env.NODE_ENV === "development" }));
  await app.register(dbPlugin, { prisma: deps.prisma, owned: deps.ownsPrisma });
  await app.register(securityPlugin, {
    corsOrigins: env.CORS_ORIGINS,
    production: env.NODE_ENV === "production",
  });
  await app.register(rateLimitPlugin, {
    global: deps.globalRateLimit ?? { max: env.RATE_LIMIT_GLOBAL_MAX, timeWindow: "1 minute" },
  });
  await app.register(cookie);
  if (deps.apiDocs !== false) await app.register(swaggerPlugin);
  if (env.STORAGE_PROVIDER === "local") await app.register(uploadsPlugin, { dir: env.UPLOAD_DIR });
  await app.register(apiV1, { prefix: API_PREFIX });

  for (const plugin of deps.extraPlugins ?? []) await app.register(plugin);

  return app;
}
