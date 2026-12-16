import type { FastifyBaseLogger, FastifyInstance } from "fastify";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { Clock } from "../lib/clock.js";
import { createAuditRepository } from "../modules/audit/audit.repository.js";
import { createAuditService } from "../modules/audit/audit.service.js";

export interface RetentionCounts {
  enquiries: number;
  careerInterests: number;
  idempotencyRecords: number;
  refreshTokens: number;
}

const DAY_MS = 86_400_000;
export const REFRESH_TOKEN_GRACE_DAYS = 30;

/** now minus N calendar months (UTC). */
export function monthsAgo(now: Date, months: number): Date {
  const d = new Date(now.getTime());
  d.setUTCMonth(d.getUTCMonth() - months);
  return d;
}

/**
 * Privacy retention (brief 8.5): removes old enquiries and career interests, expired idempotency
 * keys and long-dead refresh tokens, then writes the counts to the audit log.
 */
export async function runRetention(
  prisma: PrismaClient,
  opts: {
    clock: Clock;
    enquiryRetentionMonths: number;
    log: Pick<FastifyBaseLogger, "error" | "info">;
  },
): Promise<RetentionCounts> {
  const now = opts.clock();
  const personalCutoff = monthsAgo(now, opts.enquiryRetentionMonths);
  const idempotencyCutoff = new Date(now.getTime() - DAY_MS);
  const tokenCutoff = new Date(now.getTime() - REFRESH_TOKEN_GRACE_DAYS * DAY_MS);

  const [enquiries, interests, idempotency, tokens] = await prisma.$transaction([
    prisma.enquiry.deleteMany({ where: { createdAt: { lt: personalCutoff } } }),
    prisma.careerInterest.deleteMany({ where: { createdAt: { lt: personalCutoff } } }),
    prisma.idempotencyRecord.deleteMany({ where: { createdAt: { lt: idempotencyCutoff } } }),
    prisma.refreshToken.deleteMany({
      where: { OR: [{ expiresAt: { lt: tokenCutoff } }, { revokedAt: { lt: tokenCutoff } }] },
    }),
  ]);
  const counts: RetentionCounts = {
    enquiries: enquiries.count,
    careerInterests: interests.count,
    idempotencyRecords: idempotency.count,
    refreshTokens: tokens.count,
  };

  await createAuditService(createAuditRepository(prisma), opts.clock, opts.log).record({
    actor: null,
    action: "retention.run",
    entity: "System",
    diff: { ...counts, retentionMonths: opts.enquiryRetentionMonths },
  });
  opts.log.info({ counts }, "retention job finished");
  return counts;
}

export const RETENTION_INTERVAL_MS = DAY_MS;
/** First run shortly after start-up, so hosts that stop idle servers (Cloudflare Containers) still run the job. */
export const RETENTION_STARTUP_DELAY_MS = 60_000;

/**
 * Runs the job once shortly after start-up, then once a day while the server is up. Timers are unref'd so they never
 * keep the process alive, and nothing is scheduled when
 * NODE_ENV=test. Callers may clearInterval the result.
 */
export function startRetentionSchedule(
  app: FastifyInstance,
  intervalMs = RETENTION_INTERVAL_MS,
  startupDelayMs = RETENTION_STARTUP_DELAY_MS,
): NodeJS.Timeout | null {
  if (app.env.NODE_ENV === "test") return null;
  const run = () => {
    runRetention(app.prisma, {
      clock: app.clock,
      enquiryRetentionMonths: app.env.ENQUIRY_RETENTION_MONTHS,
      log: app.log,
    }).catch((err: unknown) => app.log.error({ err }, "retention job failed"));
  };
  const first = setTimeout(run, startupDelayMs);
  first.unref();
  const timer = setInterval(run, intervalMs);
  timer.unref();
  return timer;
}
