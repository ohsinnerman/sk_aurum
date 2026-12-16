import type { FastifyInstance } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { errorEnvelopeSchema, okList } from "../../lib/envelope.js";
import { requireRole } from "../auth/auth.guards.js";
import { createAuditRepository } from "./audit.repository.js";
import { auditListResponse, auditQuery } from "./audit.schemas.js";
import { createAuditService } from "./audit.service.js";

/** Builds the audit service from the decorated instance. */
export function auditFor(app: FastifyInstance) {
  return createAuditService(createAuditRepository(app.prisma), app.clock, app.log);
}

export const auditRoutes: FastifyPluginAsyncZod = async (app) => {
  const audit = auditFor(app);

  app.get(
    "/audit",
    {
      onRequest: requireRole("OWNER"),
      schema: {
        tags: ["admin-audit"],
        summary: "List audit log entries (newest first). OWNER only.",
        querystring: auditQuery,
        response: { 200: auditListResponse, 401: errorEnvelopeSchema, 403: errorEnvelopeSchema },
      },
    },
    async (req) => {
      const { items, meta } = await audit.list(req.query);
      return okList(items, meta);
    },
  );
};
