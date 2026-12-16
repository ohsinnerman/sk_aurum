import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { errorEnvelopeSchema, ok } from "../../lib/envelope.js";
import { createHealthRepository } from "./health.repository.js";
import { livenessResponse, readinessResponse } from "./health.schemas.js";
import { createHealthService } from "./health.service.js";

export const healthRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = createHealthService(createHealthRepository(app.prisma));

  app.get(
    "/health",
    { schema: { tags: ["health"], summary: "Liveness", response: { 200: livenessResponse } } },
    async () => ok(service.liveness()),
  );

  app.get(
    "/health/ready",
    {
      schema: {
        tags: ["health"],
        summary: "Readiness (checks the database)",
        response: { 200: readinessResponse, 503: errorEnvelopeSchema },
      },
    },
    async () => ok(await service.readiness()),
  );
};
