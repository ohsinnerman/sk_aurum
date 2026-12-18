/**
 * SK AURUM API as a plain Cloudflare Worker (runs on the Workers Free plan), with its data in Cloudflare D1.
 *
 * The same application as the Node server (src/app.ts), bundled with fastify-lite (cloudflare/lite) in place of
 * Fastify, which Workers cannot run (it compiles code with `new Function`). wrangler.jsonc sets up those aliases.
 * Differences from the Node build, all deliberate:
 * - the database is the D1 binding `DB` (the Node build uses a local SQLite file with the same migrations);
 *   D1 has no transactions, and the repositories are written for that;
 * - passwords use PBKDF2-SHA256 (src/lib/password.ts), images are cleaned but not resized
 *   (media.image.workers.ts; the admin resizes before upload);
 * - no /docs (OpenAPI) and no disk storage: STORAGE_PROVIDER must be r2 (or cloudinary);
 * - rate limits are counted per Worker isolate, not globally;
 * - the daily retention job runs from the cron trigger.
 */
import "./zod-jitless.js";
import { PrismaD1 } from "@prisma/adapter-d1";
import { env as startupEnv } from "cloudflare:workers";
import { buildApp } from "../src/app.js";
import { EnvError, loadEnv, type Env as ApiEnv } from "../src/config/env.js";
import type { PrismaClient as NodePrismaClient } from "../src/generated/prisma/client.js";
import { PrismaClient } from "../src/generated/prisma-workers/client.js";
import { runRetention } from "../src/jobs/retention.js";
import { systemClock } from "../src/lib/clock.js";
import { processImageOnWorkers } from "../src/modules/media/media.image.workers.js";
import type { LiteLogger } from "./lite/fastify.js";
import { httpsRedirect } from "./https-redirect.js";

export interface Env {
  /** The D1 database (wrangler.jsonc, d1_databases). */
  DB: D1Database;
  [key: string]: unknown;
}

function settings(env: Env): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) if (typeof v === "string") out[k] = v;
  // The Worker's database is the D1 binding; a DATABASE_URL left over from another setup is ignored.
  delete out.DATABASE_URL;
  return out;
}

/** The parts of the fastify-lite instance the Worker uses. */
interface WorkerApp {
  ready(): Promise<unknown>;
  fetch(request: Request, remoteAddress: string): Promise<Response>;
  log: LiteLogger;
}

interface Api {
  env: ApiEnv;
  app: WorkerApp;
  prisma: NodePrismaClient;
}

let api: Promise<Api> | null = null;

/** Built once per isolate. The D1 binding is not tied to one request, so one Prisma client serves them all. */
function getApi(env: Env): Promise<Api> {
  api ??= (async () => {
    const apiEnv = loadEnv(settings(env));
    if (apiEnv.STORAGE_PROVIDER === "local") {
      throw new EnvError(["STORAGE_PROVIDER=local is not available on Workers: use r2"]);
    }
    if (!env.DB)
      throw new EnvError(["The D1 binding DB is missing (wrangler.jsonc, d1_databases)"]);
    // Same generated models as Node; only the query runtime differs (workerd build).
    const prisma = new PrismaClient({
      adapter: new PrismaD1(env.DB),
    }) as unknown as NodePrismaClient;
    const app = (await buildApp({
      env: apiEnv,
      prisma,
      processImage: processImageOnWorkers,
      apiDocs: false,
    })) as unknown as WorkerApp;
    await app.ready();
    return { env: apiEnv, app, prisma };
  })().catch((err: unknown) => {
    api = null;
    throw err;
  });
  return api;
}

// Build while the isolate starts: start-up CPU is not counted against a request's limit (10 ms on the Free plan),
// and building the app is the most expensive step. If settings are missing (for example on the very first deploy,
// before the secrets exist) the error is reported by the first request instead of failing the deployment.
try {
  await getApi(startupEnv as Env);
} catch {
  // getApi already reset itself; fetch() reports the error.
}

function configError(err: unknown): Response {
  // Never echo settings back to the client; the details go to the Worker logs.
  console.error(err instanceof EnvError ? err.message : err);
  return Response.json(
    { error: { message: "Service unavailable", code: "UNAVAILABLE" } },
    { status: 503 },
  );
}

export default {
  async fetch(request, env): Promise<Response> {
    const redirect = httpsRedirect(request);
    if (redirect) return redirect;
    let a: Api;
    try {
      a = await getApi(env);
    } catch (err) {
      return configError(err);
    }
    // Cloudflare sets CF-Connecting-IP itself; clients cannot forge it. Rate limits key on this address.
    const ip = request.headers.get("cf-connecting-ip") ?? "0.0.0.0";
    return a.app.fetch(request, ip);
  },

  async scheduled(_controller, env): Promise<void> {
    const a = await getApi(env);
    await runRetention(a.prisma, {
      clock: systemClock,
      enquiryRetentionMonths: a.env.ENQUIRY_RETENTION_MONTHS,
      log: a.app.log as never,
    });
  },
} satisfies ExportedHandler<Env>;
