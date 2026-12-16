import type { FastifyInstance } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { sendCached } from "../../lib/cache.js";
import { errorEnvelopeSchema, ok } from "../../lib/envelope.js";
import { auditFor } from "../audit/audit.routes.js";
import { actorOf } from "../auth/auth.guards.js";
import { createContentRepository } from "./content.repository.js";
import {
  contentBlockResponse,
  contentBlocksResponse,
  contentKeyParams,
  publicContentResponse,
  updateContentBody,
} from "./content.schemas.js";
import { createContentService } from "./content.service.js";

function serviceFor(app: FastifyInstance) {
  return createContentService(createContentRepository(app.prisma), auditFor(app), () =>
    app.cache.clear(),
  );
}

/** Public: GET /content (cached, ETag). */
export const contentRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = serviceFor(app);

  app.get(
    "/content",
    {
      schema: {
        tags: ["public"],
        summary: "All published content blocks and site settings",
        response: { 200: publicContentResponse, 503: errorEnvelopeSchema },
      },
    },
    async (req, reply) => {
      const entry = await app.cache.getOrLoad("content", async () => ok(await service.getPublic()));
      return sendCached(req, reply, entry);
    },
  );
};

/** Admin: mounted at /admin (already authenticated, CSRF-checked on writes). */
export const contentAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = serviceFor(app);
  const errors = { 401: errorEnvelopeSchema, 403: errorEnvelopeSchema, 404: errorEnvelopeSchema };

  app.get(
    "/content",
    {
      schema: {
        tags: ["admin-content"],
        summary: "All editable content blocks, in contract order",
        response: { 200: contentBlocksResponse, 401: errorEnvelopeSchema },
      },
    },
    async () => ok(await service.listAdmin()),
  );

  app.get(
    "/content/:key",
    {
      schema: {
        tags: ["admin-content"],
        summary: "One content block",
        params: contentKeyParams,
        response: { 200: contentBlockResponse, ...errors },
      },
    },
    async (req) => ok(await service.getAdmin(req.params.key)),
  );

  app.put(
    "/content/:key",
    {
      schema: {
        tags: ["admin-content"],
        summary: "Replace a content block. The value type depends on the key; HTML is stripped.",
        params: contentKeyParams,
        body: updateContentBody,
        response: { 200: contentBlockResponse, 400: errorEnvelopeSchema, ...errors },
      },
    },
    async (req) => ok(await service.update(req.params.key, req.body.value, actorOf(req))),
  );
};
