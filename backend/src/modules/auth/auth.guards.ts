import type { FastifyInstance, FastifyRequest } from "fastify";
import type { AdminPrincipal } from "../../types/fastify.js";
import { AppError, forbidden, unauthenticated } from "../../lib/errors.js";
import { auditFor } from "../audit/audit.routes.js";
import { createAuthRepository } from "./auth.repository.js";
import { createAuthService, csrfError, type AuthService } from "./auth.service.js";
import { ACCESS_COOKIE, CSRF_COOKIE, CSRF_HEADER } from "./auth.tokens.js";

const services = new WeakMap<FastifyInstance, AuthService>();

/** One AuthService per app instance (built from the decorated dependencies). */
export function authServiceFor(app: FastifyInstance): AuthService {
  let service = services.get(app);
  if (!service) {
    service = createAuthService({
      repo: createAuthRepository(app.prisma),
      env: app.env,
      clock: app.clock,
      audit: auditFor(app),
      log: app.log,
    });
    services.set(app, service);
  }
  return service;
}

type Role = "OWNER" | "EDITOR";

/** Authenticates the access-token cookie and sets `req.admin`. 401 otherwise. */
export async function requireAuth(req: FastifyRequest): Promise<void> {
  const token = req.cookies[ACCESS_COOKIE];
  const admin = await authServiceFor(req.server).authenticate(token);
  if (!admin) throw unauthenticated();
  req.admin = admin;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Double-submit CSRF check for state-changing admin requests. Run after `requireAuth`. */
export async function requireCsrf(req: FastifyRequest): Promise<void> {
  if (SAFE_METHODS.has(req.method)) return;
  if (!req.admin) throw unauthenticated();
  const header = req.headers[CSRF_HEADER];
  const ok = authServiceFor(req.server).csrfValid(
    req.admin.sid,
    req.cookies[CSRF_COOKIE],
    typeof header === "string" ? header : undefined,
  );
  if (!ok) throw csrfError();
}

/** Route hook factory: the signed-in admin must have `role` (authenticates first if needed). */
export function requireRole(role: Role) {
  return async (req: FastifyRequest): Promise<void> => {
    if (!req.admin) await requireAuth(req);
    if (req.admin?.role !== role) throw forbidden();
  };
}

/** Rejects browser requests whose Origin is not in CORS_ORIGINS. Requests without Origin pass. */
export async function requireAllowedOrigin(req: FastifyRequest): Promise<void> {
  const origin = req.headers.origin;
  if (origin && !req.server.env.CORS_ORIGINS.includes(origin)) {
    throw new AppError("FORBIDDEN", "Origin not allowed");
  }
}

/** The signed-in admin. Only valid in handlers behind `requireAuth`. */
export function actorOf(req: FastifyRequest): { id: string; email: string } {
  if (!req.admin) throw unauthenticated();
  return { id: req.admin.id, email: req.admin.email };
}

/** The full signed-in principal. Only valid in handlers behind `requireAuth`. */
export function principalOf(req: FastifyRequest): AdminPrincipal {
  if (!req.admin) throw unauthenticated();
  return req.admin;
}
