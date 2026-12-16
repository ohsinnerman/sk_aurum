import type { FastifyPluginAsync } from "fastify";
import { auditRoutes } from "./modules/audit/audit.routes.js";
import { meRoutes } from "./modules/auth/auth.routes.js";
import { requireAuth, requireCsrf } from "./modules/auth/auth.guards.js";
import { careersAdminRoutes } from "./modules/careers/careers.routes.js";
import { categoriesAdminRoutes } from "./modules/categories/categories.routes.js";
import { contentAdminRoutes } from "./modules/content/content.routes.js";
import { enquiriesAdminRoutes } from "./modules/enquiries/enquiries.routes.js";
import { itemsAdminRoutes } from "./modules/items/items.routes.js";
import { mediaAdminRoutes } from "./modules/media/media.routes.js";
import { publishAdminRoutes } from "./modules/publish/publish.routes.js";
import { settingsAdminRoutes } from "./modules/settings/settings.routes.js";
import { usersAdminRoutes } from "./modules/users/users.routes.js";

/**
 * Everything under /api/v1/admin except /admin/auth/*. Authentication and CSRF run in onRequest,
 * so unauthenticated callers get 401 before any body is parsed or validated.
 * Role checks (OWNER-only routes) are per-route `onRequest: requireRole("OWNER")`.
 */
export const adminScope: FastifyPluginAsync = async (admin) => {
  admin.addHook("onRequest", requireAuth);
  admin.addHook("onRequest", requireCsrf);

  await admin.register(meRoutes);
  await admin.register(contentAdminRoutes);
  await admin.register(categoriesAdminRoutes);
  await admin.register(itemsAdminRoutes);
  await admin.register(mediaAdminRoutes);
  await admin.register(enquiriesAdminRoutes);
  await admin.register(careersAdminRoutes, { prefix: "/careers" });
  await admin.register(settingsAdminRoutes);
  await admin.register(publishAdminRoutes);
  await admin.register(usersAdminRoutes);
  await admin.register(auditRoutes);
};
