import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { dataEnvelope, errorEnvelopeSchema, ok } from "../../lib/envelope.js";
import { auditFor } from "../audit/audit.routes.js";
import { actorOf } from "../auth/auth.guards.js";
import { createPublishService } from "./publish.service.js";

const publishResponse = dataEnvelope(
  z.object({
    publishedAt: z.string(),
    revalidated: z.boolean(),
    error: z.string().optional(),
  }),
);

/** Admin: mounted at /admin. */
export const publishAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = createPublishService({
    prisma: app.prisma,
    env: app.env,
    clock: app.clock,
    audit: auditFor(app),
    invalidate: () => app.cache.clear(),
    log: app.log,
    fetchImpl: (...args) => fetch(...args),
  });

  app.post(
    "/publish",
    {
      schema: {
        tags: ["admin-publish"],
        summary:
          "Publish: stamp the publish time, clear API caches, ask the frontend to revalidate",
        description:
          "A failed revalidation call is reported in the response (`revalidated: false`, `error`), not thrown.",
        response: {
          200: publishResponse,
          401: errorEnvelopeSchema,
          403: errorEnvelopeSchema,
          503: errorEnvelopeSchema,
        },
      },
    },
    async (req) => ok(await service.publish(actorOf(req))),
  );
};
