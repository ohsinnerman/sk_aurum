import type { FastifyPluginAsync } from "fastify";
import { healthRoutes } from "./modules/health/health.routes.js";

export const API_PREFIX = "/api/v1";

/**
 * Every public and admin module is registered here, under /api/v1.
 * B2: add `await api.register(contentRoutes)` etc. below.
 */
export const apiV1: FastifyPluginAsync = async (api) => {
  await api.register(healthRoutes);
};
