import type { FastifyInstance } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { sendCached } from "../../lib/cache.js";
import { errorEnvelopeSchema, ok } from "../../lib/envelope.js";
import { auditFor } from "../audit/audit.routes.js";
import { actorOf } from "../auth/auth.guards.js";
import { createMediaPurger } from "../media/media.purge.js";
import { reorderMediaBody } from "../media/media.schemas.js";
import { createCategoriesRepository } from "./categories.repository.js";
import {
  adminCategoriesResponse,
  adminCategoryResponse,
  categoriesResponse,
  categoryDetailResponse,
  categorySlugParams,
  createCategoryBody,
  deletedResponse,
  idParams,
  orderResponse,
  reorderBody,
  updateCategoryBody,
} from "./categories.schemas.js";
import { createCategoriesService } from "./categories.service.js";

function serviceFor(app: FastifyInstance) {
  return createCategoriesService({
    repo: createCategoriesRepository(app.prisma),
    audit: auditFor(app),
    invalidate: () => app.cache.clear(),
    purgeMedia: createMediaPurger(app.prisma, app.storage, app.log),
  });
}

/** Public: GET /categories and /categories/:slug (cached, ETag). */
export const categoriesRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = serviceFor(app);

  app.get(
    "/categories",
    {
      schema: {
        tags: ["public"],
        summary: "Published categories, ordered",
        response: { 200: categoriesResponse },
      },
    },
    async (req, reply) => {
      const entry = await app.cache.getOrLoad("categories", async () =>
        ok(await service.listPublic()),
      );
      return sendCached(req, reply, entry);
    },
  );

  app.get(
    "/categories/:slug",
    {
      schema: {
        tags: ["public"],
        summary: "One published category with its published items and media",
        params: categorySlugParams,
        response: { 200: categoryDetailResponse, 404: errorEnvelopeSchema },
      },
    },
    async (req, reply) => {
      const { slug } = req.params;
      // Misses throw inside the loader and are never cached.
      const entry = await app.cache.getOrLoad(`category:${slug}`, async () =>
        ok(await service.getPublic(slug)),
      );
      return sendCached(req, reply, entry);
    },
  );
};

/** Admin: mounted at /admin. */
export const categoriesAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = serviceFor(app);
  const authErrors = { 401: errorEnvelopeSchema, 403: errorEnvelopeSchema };
  const tags = ["admin-categories"];

  app.get(
    "/categories",
    {
      schema: {
        tags,
        summary: "All categories including unpublished, with galleries",
        response: { 200: adminCategoriesResponse, ...authErrors },
      },
    },
    async () => {
      const rows = await service.listAdmin();
      return { data: rows, meta: { page: 1, pageSize: rows.length, total: rows.length } };
    },
  );

  app.get(
    "/categories/:id",
    {
      schema: {
        tags,
        summary: "One category (admin view)",
        params: idParams,
        response: { 200: adminCategoryResponse, 404: errorEnvelopeSchema, ...authErrors },
      },
    },
    async (req) => ok(await service.getAdmin(req.params.id)),
  );

  app.post(
    "/categories",
    {
      schema: {
        tags,
        summary: "Create a category (appended to the end)",
        body: createCategoryBody,
        response: {
          201: adminCategoryResponse,
          400: errorEnvelopeSchema,
          409: errorEnvelopeSchema,
          ...authErrors,
        },
      },
    },
    async (req, reply) => {
      const created = await service.create(req.body, actorOf(req));
      return reply.code(201).send(ok(created));
    },
  );

  // Static path first: it must not be captured by /categories/:id.
  app.put(
    "/categories/order",
    {
      schema: {
        tags,
        summary: "Reorder all categories. ids must list every category once.",
        body: reorderBody,
        response: { 200: orderResponse, 400: errorEnvelopeSchema, ...authErrors },
      },
    },
    async (req) => ok(await service.reorder(req.body.ids, actorOf(req))),
  );

  app.patch(
    "/categories/:id",
    {
      schema: {
        tags,
        summary: "Update a category (name, description, iconKey, SEO, isPublished)",
        params: idParams,
        body: updateCategoryBody,
        response: {
          200: adminCategoryResponse,
          400: errorEnvelopeSchema,
          404: errorEnvelopeSchema,
          ...authErrors,
        },
      },
    },
    async (req) => ok(await service.update(req.params.id, req.body, actorOf(req))),
  );

  app.delete(
    "/categories/:id",
    {
      schema: {
        tags,
        summary: "Delete a category. 409 while it still has items.",
        params: idParams,
        response: {
          200: deletedResponse,
          404: errorEnvelopeSchema,
          409: errorEnvelopeSchema,
          ...authErrors,
        },
      },
    },
    async (req) => ok(await service.remove(req.params.id, actorOf(req))),
  );

  app.put(
    "/categories/:id/media/order",
    {
      schema: {
        tags,
        summary: "Reorder a category gallery. The first image becomes the cover.",
        params: idParams,
        body: reorderMediaBody,
        response: {
          200: orderResponse,
          400: errorEnvelopeSchema,
          404: errorEnvelopeSchema,
          ...authErrors,
        },
      },
    },
    async (req) => ok(await service.reorderGallery(req.params.id, req.body.ids, actorOf(req))),
  );
};
