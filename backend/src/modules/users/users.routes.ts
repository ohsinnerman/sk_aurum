import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { errorEnvelopeSchema, ok, okList } from "../../lib/envelope.js";
import { auditFor } from "../audit/audit.routes.js";
import { actorOf, requireRole } from "../auth/auth.guards.js";
import { createUsersRepository } from "./users.repository.js";
import {
  createUserBody,
  userDeletedResponse,
  userIdParams,
  userResponse,
  usersResponse,
} from "./users.schemas.js";
import { createUsersService } from "./users.service.js";

/** Admin: mounted at /admin. OWNER only. */
export const usersAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = createUsersService(createUsersRepository(app.prisma), auditFor(app));
  const tags = ["admin-users"];
  const authErrors = { 401: errorEnvelopeSchema, 403: errorEnvelopeSchema };
  const onRequest = requireRole("OWNER");

  app.get(
    "/users",
    {
      onRequest,
      schema: {
        tags,
        summary: "List admin users. OWNER only.",
        response: { 200: usersResponse, ...authErrors },
      },
    },
    async () => {
      const { items, meta } = await service.list();
      return okList(items, meta);
    },
  );

  app.post(
    "/users",
    {
      onRequest,
      schema: {
        tags,
        summary: "Create an EDITOR with a password (min 12 chars, mixed). OWNER only.",
        body: createUserBody,
        response: {
          201: userResponse,
          400: errorEnvelopeSchema,
          409: errorEnvelopeSchema,
          ...authErrors,
        },
      },
    },
    async (req, reply) =>
      reply.code(201).send(ok(await service.createEditor(req.body, actorOf(req)))),
  );

  app.delete(
    "/users/:id",
    {
      onRequest,
      schema: {
        tags,
        summary: "Delete a user. Not yourself, not the last owner. OWNER only.",
        params: userIdParams,
        response: {
          200: userDeletedResponse,
          404: errorEnvelopeSchema,
          409: errorEnvelopeSchema,
          ...authErrors,
        },
      },
    },
    async (req) => ok(await service.remove(req.params.id, actorOf(req))),
  );
};
