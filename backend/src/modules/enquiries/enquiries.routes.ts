import type { FastifyInstance } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { errorEnvelopeSchema, ok, okList } from "../../lib/envelope.js";
import { enquiryRateLimit } from "../../plugins/rate-limit.js";
import { auditFor } from "../audit/audit.routes.js";
import { actorOf, requireRole } from "../auth/auth.guards.js";
import { createEnquiriesRepository } from "./enquiries.repository.js";
import {
  adminEnquiriesResponse,
  adminEnquiryResponse,
  deleteByEmailBody,
  deleteByEmailResponse,
  enquiryBody,
  enquiryExportQuery,
  enquiryHeaders,
  enquiryIdParams,
  enquiryListQuery,
  receivedResponse,
  retryEmailResponse,
  updateStatusBody,
} from "./enquiries.schemas.js";
import { createEnquiriesService, type EnquiriesService } from "./enquiries.service.js";

function serviceFor(app: FastifyInstance, mailWaitMs?: number): EnquiriesService {
  return createEnquiriesService({
    repo: createEnquiriesRepository(app.prisma),
    mailer: app.mailer,
    clock: app.clock,
    env: app.env,
    audit: auditFor(app),
    log: app.log,
    mailWaitMs,
  });
}

/** Public: POST /enquiries. */
export const enquiriesRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = serviceFor(app);
  // Let in-flight mail finish before the process exits.
  app.addHook("onClose", async () => {
    await service.drain();
  });

  app.post(
    "/enquiries",
    {
      ...enquiryRateLimit(),
      schema: {
        tags: ["public"],
        summary: "Submit the contact form",
        description:
          "Honeypot or too-fast submissions get the same 201 and are discarded. A repeated " +
          "Idempotency-Key within 24 hours replays the first response.",
        headers: enquiryHeaders,
        body: enquiryBody,
        response: {
          201: receivedResponse,
          400: errorEnvelopeSchema,
          409: errorEnvelopeSchema,
          429: errorEnvelopeSchema,
        },
      },
    },
    async (req, reply) => {
      const result = await service.submit(req.body, {
        ip: req.ip,
        userAgent: req.headers["user-agent"] ?? null,
        idempotencyKey: req.headers["idempotency-key"],
      });
      return reply.code(201).send(ok(result));
    },
  );
};

/** Admin: mounted at /admin. */
export const enquiriesAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = serviceFor(app);
  const tags = ["admin-enquiries"];
  const authErrors = { 401: errorEnvelopeSchema, 403: errorEnvelopeSchema };

  app.get(
    "/enquiries",
    {
      schema: {
        tags,
        summary: "List enquiries, newest first (filter by status, search name/email with q)",
        querystring: enquiryListQuery,
        response: { 200: adminEnquiriesResponse, ...authErrors },
      },
    },
    async (req) => {
      const { items, meta } = await service.list(req.query);
      return okList(items, meta);
    },
  );

  app.get(
    "/enquiries/export.csv",
    {
      schema: {
        tags,
        summary: "Export enquiries as CSV (formula-injection safe)",
        querystring: enquiryExportQuery,
        response: { 200: z.string(), 401: errorEnvelopeSchema, 403: errorEnvelopeSchema },
      },
    },
    async (req, reply) => {
      const csv = await service.exportCsv(req.query);
      return reply
        .header("Content-Type", "text/csv; charset=utf-8")
        .header("Content-Disposition", 'attachment; filename="enquiries.csv"')
        .header("Cache-Control", "no-store")
        .send(csv);
    },
  );

  app.post(
    "/enquiries/retry-email",
    {
      schema: {
        tags,
        summary: "Resend owner notifications that failed",
        response: { 200: retryEmailResponse, ...authErrors },
      },
    },
    async (req) => ok(await service.retryFailedEmails(actorOf(req))),
  );

  app.delete(
    "/enquiries/by-email",
    {
      onRequest: requireRole("OWNER"),
      schema: {
        tags,
        summary:
          "Privacy request: delete all enquiries and career interests for an email. OWNER only.",
        body: deleteByEmailBody,
        response: { 200: deleteByEmailResponse, 400: errorEnvelopeSchema, ...authErrors },
      },
    },
    async (req) => ok(await service.deleteByEmail(req.body.email, actorOf(req))),
  );

  app.patch(
    "/enquiries/:id",
    {
      schema: {
        tags,
        summary: "Change an enquiry's status",
        params: enquiryIdParams,
        body: updateStatusBody,
        response: {
          200: adminEnquiryResponse,
          400: errorEnvelopeSchema,
          404: errorEnvelopeSchema,
          ...authErrors,
        },
      },
    },
    async (req) => ok(await service.updateStatus(req.params.id, req.body.status, actorOf(req))),
  );
};
