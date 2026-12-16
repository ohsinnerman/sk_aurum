import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { errorEnvelopeSchema, ok } from "../../lib/envelope.js";
import { auditFor } from "../audit/audit.routes.js";
import { actorOf, requireRole } from "../auth/auth.guards.js";
import { createSettingsRepository } from "./settings.repository.js";
import { settingsResponse, updateSettingsBody } from "./settings.schemas.js";
import { createSettingsService } from "./settings.service.js";

/** Admin: mounted at /admin. OWNER only. */
export const settingsAdminRoutes: FastifyPluginAsyncZod = async (app) => {
  const service = createSettingsService(createSettingsRepository(app.prisma), auditFor(app), () =>
    app.cache.clear(),
  );
  const authErrors = { 401: errorEnvelopeSchema, 403: errorEnvelopeSchema };

  app.get(
    "/settings",
    {
      onRequest: requireRole("OWNER"),
      schema: {
        tags: ["admin-settings"],
        summary: "Site settings. OWNER only.",
        response: { 200: settingsResponse, 404: errorEnvelopeSchema, ...authErrors },
      },
    },
    async () => ok(await service.get()),
  );

  app.put(
    "/settings",
    {
      onRequest: requireRole("OWNER"),
      schema: {
        tags: ["admin-settings"],
        summary: "Replace site settings. OWNER only.",
        body: updateSettingsBody,
        response: { 200: settingsResponse, 400: errorEnvelopeSchema, ...authErrors },
      },
    },
    async (req) => ok(await service.update(req.body, actorOf(req))),
  );
};
