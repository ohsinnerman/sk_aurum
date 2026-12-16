import rateLimit from "@fastify/rate-limit";
import type { FastifyRequest, RouteShorthandOptions } from "fastify";
import fp from "fastify-plugin";
import { AppError } from "../lib/errors.js";

export interface LimitSpec {
  max: number;
  timeWindow: string;
}

/** Limits from brief section 8.5. */
export const LIMITS = {
  global: { max: 100, timeWindow: "1 minute" },
  enquiries: { max: 5, timeWindow: "1 hour" },
  login: { max: 5, timeWindow: "15 minutes" },
} as const satisfies Record<string, LimitSpec>;

export const rateLimitPlugin = fp<{ global?: LimitSpec }>(
  async (app, opts) => {
    const spec = opts.global ?? LIMITS.global;
    await app.register(rateLimit, {
      global: true,
      max: spec.max,
      timeWindow: spec.timeWindow,
      keyGenerator: (req) => req.ip,
      errorResponseBuilder: (_req, ctx) => {
        const err = new AppError(
          "RATE_LIMITED",
          `Too many requests. Try again in ${Math.ceil(ctx.ttl / 1000)} seconds.`,
        );
        return Object.assign(err, { statusCode: 429 });
      },
    });
  },
  { name: "rate-limit" },
);

/** Route `config` fragment: spread into a route's options. Keyed by IP unless keyGenerator given. */
export function routeLimit(
  spec: LimitSpec,
  extra: { keyGenerator?: (req: FastifyRequest) => string; hook?: "onRequest" | "preHandler" } = {},
): Pick<RouteShorthandOptions, "config"> {
  return {
    config: {
      rateLimit: {
        max: spec.max,
        timeWindow: spec.timeWindow,
        keyGenerator: extra.keyGenerator ?? ((req: FastifyRequest) => req.ip),
        ...(extra.hook ? { hook: extra.hook } : {}),
      },
    },
  };
}

/** POST /enquiries and /careers/interest: 5 per hour per IP. */
export const enquiryRateLimit = () => routeLimit(LIMITS.enquiries);

/**
 * Login: 5 per 15 minutes keyed by IP + email. The email lives in the body, so the hook must
 * run after body parsing (preHandler).
 */
export const loginRateLimit = () =>
  routeLimit(LIMITS.login, { hook: "preHandler", keyGenerator: loginKey });

export function loginKey(req: FastifyRequest): string {
  const body = req.body as { email?: unknown } | undefined;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  return `${req.ip}|${email}`;
}
