import { createRequire } from "node:module";
import type { FastifyServerOptions } from "fastify";
import type { Env } from "../config/env.js";

/** Paths pino replaces with [REDACTED]. Covers headers, bodies and nested user objects. */
export const REDACT_PATHS: string[] = [
  "req.headers.authorization",
  "req.headers.cookie",
  'req.headers["x-csrf-token"]',
  'res.headers["set-cookie"]',
  "headers.authorization",
  "headers.cookie",
  "password",
  "token",
  "email",
  "*.password",
  "*.passwordHash",
  "*.token",
  "*.accessToken",
  "*.refreshToken",
  "*.email",
  "*.authorization",
  "*.cookie",
];

/** pino-pretty is a devDependency: absent from production images, so check before using it. */
function hasPinoPretty(): boolean {
  try {
    // Created lazily: only development builds reach this, never the Cloudflare Worker.
    createRequire(import.meta.url).resolve("pino-pretty");
    return true;
  } catch {
    return false;
  }
}

export function buildLoggerOptions(
  env: Pick<Env, "NODE_ENV" | "LOG_LEVEL">,
): NonNullable<FastifyServerOptions["logger"]> {
  const base = {
    level: env.NODE_ENV === "test" ? "silent" : env.LOG_LEVEL,
    redact: { paths: REDACT_PATHS, censor: "[REDACTED]" },
  };
  if (env.NODE_ENV === "development" && hasPinoPretty()) {
    return {
      ...base,
      transport: {
        target: "pino-pretty",
        options: { translateTime: "HH:MM:ss", ignore: "pid,hostname" },
      },
    };
  }
  return base;
}
