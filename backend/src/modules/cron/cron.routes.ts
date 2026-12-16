import { timingSafeEqual } from "node:crypto";
import type { FastifyRequest } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { runRetention } from "../../jobs/retention.js";
import { errorEnvelopeSchema, ok } from "../../lib/envelope.js";
import { unauthenticated } from "../../lib/errors.js";

/** Constant-time check of `Authorization: Bearer <CRON_SECRET>`. False when no secret is configured. */
export function isCronAuthorized(req: FastifyRequest, secret: string | undefined): boolean {
  if (!secret) return false;
  const header = req.headers.authorization ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  // timingSafeEqual needs equal lengths; a length mismatch is rejected after a dummy compare.
  if (given.length !== expected.length) {
    timingSafeEqual(expected, expected);
    return false;
  }
  return timingSafeEqual(given, expected);
}

const countsSchema = z.object({
  enquiries: z.number().int(),
  careerInterests: z.number().int(),
  idempotencyRecords: z.number().int(),
  refreshTokens: z.number().int(),
});

/** Internal endpoints called by Vercel Cron. Hidden from the public OpenAPI document. */
export const cronRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/internal/cron/retention",
    {
      schema: {
        hide: true,
        tags: ["internal"],
        summary: "Runs the data-retention job (Vercel Cron)",
        response: { 200: z.object({ data: countsSchema }), 401: errorEnvelopeSchema },
      },
    },
    async (req) => {
      if (!isCronAuthorized(req, app.env.CRON_SECRET)) {
        throw unauthenticated("Invalid or missing cron credentials");
      }
      const counts = await runRetention(app.prisma, {
        clock: app.clock,
        enquiryRetentionMonths: app.env.ENQUIRY_RETENTION_MONTHS,
        log: app.log,
      });
      return ok(counts);
    },
  );
};
