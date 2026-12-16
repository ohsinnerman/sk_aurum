import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { errorEnvelopeSchema, ok, okList } from "../../lib/envelope.js";
import { auditFor } from "../audit/audit.routes.js";
import { actorOf } from "../auth/auth.guards.js";
import { idParams } from "../categories/categories.schemas.js";
import { createMediaPurger } from "../media/media.purge.js";
import { reorderMediaBody } from "../media/media.schemas.js";
import { createItemsRepository } from "./items.repository.js";
import {
  createItemBody,
  itemDeletedResponse,
  itemOrderResponse,
  itemResponse,
  itemsQuery,
  itemsResponse,
  reorderItemsBody,
  updateItemBody,
} from "./items.schemas.js";
import { createItemsService } from "./items.service.js";

/** Admin: mounted at /admin. */
export const itemsAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = createItemsService({
    repo: createItemsRepository(app.prisma),
    audit: auditFor(app),
    invalidate: () => app.cache.clear(),
    purgeMedia: createMediaPurger(app.prisma, app.storage, app.log),
  });
  const tags = ["admin-items"];
  const authErrors = { 401: errorEnvelopeSchema, 403: errorEnvelopeSchema };
  const notFound404 = { 404: errorEnvelopeSchema };

  app.get(
    "/items",
    {
      schema: {
        tags,
        summary: "List items (paginated; filter by categoryId and published)",
        querystring: itemsQuery,
        response: { 200: itemsResponse, ...authErrors },
      },
    },
    async (req) => {
      const { items, meta } = await service.list(req.query);
      return okList(items, meta);
    },
  );

  app.get(
    "/items/:id",
    {
      schema: {
        tags,
        summary: "One item",
        params: idParams,
        response: { 200: itemResponse, ...notFound404, ...authErrors },
      },
    },
    async (req) => ok(await service.get(req.params.id)),
  );

  app.post(
    "/items",
    {
      schema: {
        tags,
        summary: "Create an item (draft by default, appended to its category)",
        body: createItemBody,
        response: {
          201: itemResponse,
          400: errorEnvelopeSchema,
          409: errorEnvelopeSchema,
          ...authErrors,
        },
      },
    },
    async (req, reply) => reply.code(201).send(ok(await service.create(req.body, actorOf(req)))),
  );

  app.put(
    "/items/order",
    {
      schema: {
        tags,
        summary: "Reorder the items of one category. ids must list every item once.",
        body: reorderItemsBody,
        response: {
          200: itemOrderResponse,
          400: errorEnvelopeSchema,
          ...notFound404,
          ...authErrors,
        },
      },
    },
    async (req) => ok(await service.reorder(req.body.categoryId, req.body.ids, actorOf(req))),
  );

  app.patch(
    "/items/:id",
    {
      schema: {
        tags,
        summary: "Update an item",
        params: idParams,
        body: updateItemBody,
        response: {
          200: itemResponse,
          400: errorEnvelopeSchema,
          409: errorEnvelopeSchema,
          ...notFound404,
          ...authErrors,
        },
      },
    },
    async (req) => ok(await service.update(req.params.id, req.body, actorOf(req))),
  );

  for (const [path, action] of [
    ["publish", "publish"],
    ["unpublish", "unpublish"],
  ] as const) {
    app.post(
      `/items/:id/${path}`,
      {
        schema: {
          tags,
          summary: `${path === "publish" ? "Publish" : "Unpublish"} an item`,
          params: idParams,
          response: { 200: itemResponse, ...notFound404, ...authErrors },
        },
      },
      async (req) => ok(await service[action](req.params.id, actorOf(req))),
    );
  }

  app.delete(
    "/items/:id",
    {
      schema: {
        tags,
        summary: "Delete an item and its photographs",
        params: idParams,
        response: { 200: itemDeletedResponse, ...notFound404, ...authErrors },
      },
    },
    async (req) => ok(await service.remove(req.params.id, actorOf(req))),
  );

  app.put(
    "/items/:id/media/order",
    {
      schema: {
        tags,
        summary: "Reorder an item gallery",
        params: idParams,
        body: reorderMediaBody,
        response: {
          200: itemOrderResponse,
          400: errorEnvelopeSchema,
          ...notFound404,
          ...authErrors,
        },
      },
    },
    async (req) => ok(await service.reorderGallery(req.params.id, req.body.ids, actorOf(req))),
  );
};
