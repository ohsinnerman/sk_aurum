/**
 * Cloudflare Worker in front of the SK AURUM API container (Cloudflare Containers).
 *
 * The API itself is the unchanged Fastify app, built from backend/Dockerfile. This Worker:
 * - starts one container on demand and forwards every request to it (it sleeps after SLEEP_AFTER without traffic);
 * - passes the API's settings (Worker vars and secrets) into the container as environment variables;
 * - replaces any client-sent X-Forwarded-For with Cloudflare's verified client IP, so rate limits cannot be spoofed
 *   (the container runs with TRUST_PROXY=1);
 * - wakes the container once a day (cron) so the enquiry retention job runs even on quiet days.
 */
import { Container } from "@cloudflare/containers";

import { containerEnv, forwardRequest, type ApiEnvKey } from "./forward.js";

export interface Env extends Partial<Record<ApiEnvKey, string>> {
  API: DurableObjectNamespace<ApiContainer>;
}

export class ApiContainer extends Container<Env> {
  defaultPort = 4000;
  sleepAfter = "15m";
  enableInternet = true;

  constructor(ctx: DurableObjectState<Record<string, never>>, env: Env) {
    super(ctx, env);
    this.envVars = containerEnv(env as unknown as Record<string, unknown>);
  }
}

/** One instance: sessions, rate limits and uploads all go through the same API process. */
function api(env: Env) {
  return env.API.getByName("api");
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return api(env).fetch(forwardRequest(request));
  },

  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    // Waking the API runs its start-up retention pass (about a minute after boot).
    await api(env).fetch(new Request("http://api.internal/api/v1/health"));
  },
} satisfies ExportedHandler<Env>;
