import multipart from "@fastify/multipart";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { errorEnvelopeSchema, ok, okList } from "../../lib/envelope.js";
import { payloadTooLarge, unsupportedMediaType } from "../../lib/errors.js";
import { auditFor } from "../audit/audit.routes.js";
import { actorOf } from "../auth/auth.guards.js";
import { deletedResponse } from "../categories/categories.schemas.js";
import { createMediaPurger } from "./media.purge.js";
import { createMediaRepository } from "./media.repository.js";
import {
  mediaIdParams,
  mediaListQuery,
  mediaListResponse,
  mediaResponse,
  updateMediaBody,
} from "./media.schemas.js";
import { createMediaService } from "./media.service.js";

/**
 * Vercel Functions reject request bodies over 4.5 MB, so the file limit leaves headroom for the
 * multipart envelope and the other fields. The admin UI downsizes photos before upload to fit.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Admin: mounted at /admin. */
export const mediaAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  await app.register(multipart, {
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 6, fieldSize: 2048, parts: 8 },
  });

  const service = createMediaService({
    repo: createMediaRepository(app.prisma),
    storage: app.storage,
    audit: auditFor(app),
    invalidate: () => app.cache.clear(),
    purgeMedia: createMediaPurger(app.prisma, app.storage, app.log),
    log: app.log,
  });
  const tags = ["admin-media"];
  const authErrors = { 401: errorEnvelopeSchema, 403: errorEnvelopeSchema };
  const notFound404 = { 404: errorEnvelopeSchema };

  app.post(
    "/media",
    {
      schema: {
        tags,
        summary: "Upload a photograph",
        description:
          "multipart/form-data with a single `file` part (JPEG, PNG, WebP or AVIF, max 4 MB, " +
          "checked by magic bytes), a required non-empty `alt` field and an optional `categoryId` " +
          "or `itemId` to attach it to. The image is re-encoded to WebP with all metadata removed, " +
          "capped at 2400px, with 640/1280/2400px variants and a blur placeholder.",
        consumes: ["multipart/form-data"],
        response: {
          201: mediaResponse,
          400: errorEnvelopeSchema,
          413: errorEnvelopeSchema,
          415: errorEnvelopeSchema,
          500: errorEnvelopeSchema,
          ...authErrors,
        },
      },
    },
    async (req, reply) => {
      if (!req.isMultipart()) throw unsupportedMediaType("Expected multipart/form-data");
      let file: Buffer | null = null;
      const fields: Record<string, string> = {};
      for await (const part of req.parts()) {
        if (part.type === "file") {
          if (part.fieldname !== "file" || file) {
            part.file.resume();
            continue;
          }
          // Throws a 413 error when the 4 MB limit is exceeded.
          try {
            file = await part.toBuffer();
          } catch (err) {
            if ((err as { code?: string }).code === "FST_REQ_FILE_TOO_LARGE") {
              throw payloadTooLarge("Photo is larger than 4 MB. Choose a smaller image.");
            }
            throw err;
          }
        } else if (typeof part.value === "string") {
          fields[part.fieldname] = part.value;
        }
      }
      const created = await service.upload(file, fields, actorOf(req));
      return reply.code(201).send(ok(created));
    },
  );

  app.get(
    "/media",
    {
      schema: {
        tags,
        summary: "List media (paginated; filter by categoryId or itemId)",
        querystring: mediaListQuery,
        response: { 200: mediaListResponse, ...authErrors },
      },
    },
    async (req) => {
      const { items, meta } = await service.list(req.query);
      return okList(items, meta);
    },
  );

  app.get(
    "/media/:id",
    {
      schema: {
        tags,
        summary: "One media asset",
        params: mediaIdParams,
        response: { 200: mediaResponse, ...notFound404, ...authErrors },
      },
    },
    async (req) => ok(await service.get(req.params.id)),
  );

  app.patch(
    "/media/:id",
    {
      schema: {
        tags,
        summary: "Update alt text",
        params: mediaIdParams,
        body: updateMediaBody,
        response: { 200: mediaResponse, 400: errorEnvelopeSchema, ...notFound404, ...authErrors },
      },
    },
    async (req) => ok(await service.updateAlt(req.params.id, req.body, actorOf(req))),
  );

  app.delete(
    "/media/:id",
    {
      schema: {
        tags,
        summary: "Delete a photograph (database row and stored files)",
        params: mediaIdParams,
        response: { 200: deletedResponse, ...notFound404, ...authErrors },
      },
    },
    async (req) => ok(await service.remove(req.params.id, actorOf(req))),
  );
};
