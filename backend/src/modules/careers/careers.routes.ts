import type { FastifyInstance } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { sendCached } from "../../lib/cache.js";
import { errorEnvelopeSchema, ok, okList } from "../../lib/envelope.js";
import { enquiryRateLimit } from "../../plugins/rate-limit.js";
import { auditFor } from "../audit/audit.routes.js";
import { actorOf } from "../auth/auth.guards.js";
import { createCareersRepository } from "./careers.repository.js";
import {
  adminOpeningResponse,
  adminOpeningsResponse,
  careerInterestBody,
  createOpeningBody,
  interestsResponse,
  openingDeletedResponse,
  openingIdParams,
  openingListQuery,
  openingsResponse,
  receivedResponse,
  updateOpeningBody,
} from "./careers.schemas.js";
import { createCareersService } from "./careers.service.js";

function serviceFor(app: FastifyInstance) {
  return createCareersService({
    repo: createCareersRepository(app.prisma),
    mailer: app.mailer,
    clock: app.clock,
    env: app.env,
    audit: auditFor(app),
    invalidate: () => app.cache.clear(),
    log: app.log,
  });
}

/** Public: GET /careers/openings and POST /careers/interest. */
export const careersRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = serviceFor(app);
  app.addHook("onClose", async () => {
    await service.drain();
  });

  app.get(
    "/careers/openings",
    {
      schema: {
        tags: ["public"],
        summary: "Active job openings, newest first",
        response: { 200: openingsResponse },
      },
    },
    async (req, reply) => {
      const entry = await app.cache.getOrLoad("openings", async () =>
        ok(await service.listPublicOpenings()),
      );
      return sendCached(req, reply, entry);
    },
  );

  app.post(
    "/careers/interest",
    {
      ...enquiryRateLimit(),
      schema: {
        tags: ["public"],
        summary: "Submit a careers interest form",
        description: "Honeypot or too-fast submissions get the same 201 and are discarded.",
        body: careerInterestBody,
        response: { 201: receivedResponse, 400: errorEnvelopeSchema, 429: errorEnvelopeSchema },
      },
    },
    async (req, reply) =>
      reply.code(201).send(ok(await service.submitInterest(req.body, { ip: req.ip }))),
  );
};

/** Admin: mounted at /admin/careers. */
export const careersAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = serviceFor(app);
  const tags = ["admin-careers"];
  const authErrors = { 401: errorEnvelopeSchema, 403: errorEnvelopeSchema };
  const notFound404 = { 404: errorEnvelopeSchema };

  app.get(
    "/openings",
    {
      schema: {
        tags,
        summary: "All openings including inactive",
        querystring: openingListQuery,
        response: { 200: adminOpeningsResponse, ...authErrors },
      },
    },
    async (req) => {
      const { items, meta } = await service.listOpenings(req.query);
      return okList(items, meta);
    },
  );

  app.post(
    "/openings",
    {
      schema: {
        tags,
        summary: "Create an opening",
        body: createOpeningBody,
        response: { 201: adminOpeningResponse, 400: errorEnvelopeSchema, ...authErrors },
      },
    },
    async (req, reply) =>
      reply.code(201).send(ok(await service.createOpening(req.body, actorOf(req)))),
  );

  app.get(
    "/openings/:id",
    {
      schema: {
        tags,
        summary: "One opening",
        params: openingIdParams,
        response: { 200: adminOpeningResponse, ...notFound404, ...authErrors },
      },
    },
    async (req) => ok(await service.getOpening(req.params.id)),
  );

  app.patch(
    "/openings/:id",
    {
      schema: {
        tags,
        summary: "Update an opening",
        params: openingIdParams,
        body: updateOpeningBody,
        response: {
          200: adminOpeningResponse,
          400: errorEnvelopeSchema,
          ...notFound404,
          ...authErrors,
        },
      },
    },
    async (req) => ok(await service.updateOpening(req.params.id, req.body, actorOf(req))),
  );

  app.delete(
    "/openings/:id",
    {
      schema: {
        tags,
        summary: "Delete an opening (interests are kept, unlinked)",
        params: openingIdParams,
        response: { 200: openingDeletedResponse, ...notFound404, ...authErrors },
      },
    },
    async (req) => ok(await service.deleteOpening(req.params.id, actorOf(req))),
  );

  app.get(
    "/interests",
    {
      schema: {
        tags,
        summary: "Careers interests, newest first",
        querystring: openingListQuery,
        response: { 200: interestsResponse, ...authErrors },
      },
    },
    async (req) => {
      const { items, meta } = await service.listInterests(req.query);
      return okList(items, meta);
    },
  );

  app.get(
    "/interests/export.csv",
    {
      schema: {
        tags,
        summary: "Export careers interests as CSV (formula-injection safe)",
        response: { 200: z.string(), 401: errorEnvelopeSchema, 403: errorEnvelopeSchema },
      },
    },
    async (_req, reply) =>
      reply
        .header("Content-Type", "text/csv; charset=utf-8")
        .header("Content-Disposition", 'attachment; filename="career-interests.csv"')
        .header("Cache-Control", "no-store")
        .send(await service.exportInterestsCsv()),
  );
};
