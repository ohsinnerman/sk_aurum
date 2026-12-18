import type { FastifyBaseLogger } from "fastify";
import type { Env } from "../../config/env.js";
import type { Clock } from "../../lib/clock.js";
import { unavailable } from "../../lib/errors.js";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { AuditActor, AuditService } from "../audit/audit.service.js";

export const REVALIDATE_TIMEOUT_MS = 5000;
export const REVALIDATE_TAGS = ["content", "categories", "openings"] as const;

export function createPublishService(deps: {
  prisma: PrismaClient;
  env: Env;
  clock: Clock;
  audit: AuditService;
  invalidate: () => void;
  log: Pick<FastifyBaseLogger, "warn">;
  /** Looked up at call time so tests can swap it. */
  fetchImpl?: typeof fetch;
}) {
  const { prisma, env, clock, audit, invalidate, log } = deps;

  return {
    async publish(actor: AuditActor) {
      const publishedAt = clock();
      const updated = await prisma.siteSetting.updateMany({
        where: { id: "singleton" },
        data: { lastPublishedAt: publishedAt },
      });
      if (updated.count === 0) throw unavailable("Site settings are not initialised");
      invalidate();

      let revalidated = false;
      let error: string | undefined;
      try {
        const res = await (deps.fetchImpl ?? fetch)(env.FRONTEND_REVALIDATE_URL, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-revalidate-secret": env.REVALIDATE_SECRET,
          },
          body: JSON.stringify({ tags: REVALIDATE_TAGS }),
          signal: AbortSignal.timeout(REVALIDATE_TIMEOUT_MS),
          // Never follow a redirect (it could carry the secret elsewhere): a 3xx simply counts as a failure below.
          // Not "error": Cloudflare Workers reject that value outright, which made every Publish fail there.
          redirect: "manual",
        });
        if (res.ok) revalidated = true;
        else error = `Frontend responded with HTTP ${res.status}`;
      } catch (err) {
        // Never echo the URL or secret: only a short reason.
        error =
          err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")
            ? "Frontend did not respond within 5 seconds"
            : "Could not reach the frontend";
        log.warn({ err }, "revalidation request failed");
      }

      await audit.record({
        actor,
        action: "publish",
        entity: "SiteSetting",
        entityId: "singleton",
        diff: { publishedAt: publishedAt.toISOString(), revalidated, ...(error ? { error } : {}) },
      });
      return { publishedAt: publishedAt.toISOString(), revalidated, ...(error ? { error } : {}) };
    },
  };
}
export type PublishService = ReturnType<typeof createPublishService>;
