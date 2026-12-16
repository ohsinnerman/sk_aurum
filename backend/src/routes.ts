import type { FastifyPluginAsync } from "fastify";
import { API_PREFIX } from "./api-prefix.js";
import { adminScope } from "./admin-scope.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { careersRoutes } from "./modules/careers/careers.routes.js";
import { categoriesRoutes } from "./modules/categories/categories.routes.js";
import { cronRoutes } from "./modules/cron/cron.routes.js";
import { contentRoutes } from "./modules/content/content.routes.js";
import { enquiriesRoutes } from "./modules/enquiries/enquiries.routes.js";
import { healthRoutes } from "./modules/health/health.routes.js";

export { API_PREFIX };

/** Every public and admin module is registered here, under /api/v1. */
export const apiV1: FastifyPluginAsync = async (api) => {
  // Public
  await api.register(healthRoutes);
  await api.register(contentRoutes);
  await api.register(categoriesRoutes);
  await api.register(careersRoutes);
  await api.register(enquiriesRoutes);
  // Internal: Vercel Cron (Bearer CRON_SECRET). Not part of the public docs.
  await api.register(cronRoutes);

  // Admin: session lifecycle is public/self-authenticating, everything else sits behind the scope.
  await api.register(authRoutes, { prefix: "/admin/auth" });
  await api.register(adminScope, { prefix: "/admin" });
};
