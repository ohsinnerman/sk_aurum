import type { FastifyReply } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { errorEnvelopeSchema, ok } from "../../lib/envelope.js";
import { AppError } from "../../lib/errors.js";
import { loginRateLimit } from "../../plugins/rate-limit.js";
import { API_PREFIX } from "../../api-prefix.js";
import { authServiceFor, principalOf, requireAllowedOrigin } from "./auth.guards.js";
import { loginBody, loginResponse, meResponse, refreshResponse } from "./auth.schemas.js";
import type { SessionTokens } from "./auth.service.js";
import { ACCESS_COOKIE, CSRF_COOKIE, CSRF_HEADER, REFRESH_COOKIE } from "./auth.tokens.js";

export const REFRESH_COOKIE_PATH = `${API_PREFIX}/admin/auth`;

function setSessionCookies(reply: FastifyReply, secure: boolean, t: SessionTokens): void {
  const base = { secure, sameSite: "lax" as const };
  void reply
    .setCookie(ACCESS_COOKIE, t.accessToken, {
      ...base,
      httpOnly: true,
      path: "/",
      maxAge: t.accessMaxAgeSeconds,
    })
    .setCookie(REFRESH_COOKIE, t.refreshToken, {
      ...base,
      httpOnly: true,
      path: REFRESH_COOKIE_PATH,
      maxAge: t.refreshMaxAgeSeconds,
    })
    // Readable by the admin UI (double-submit CSRF token).
    .setCookie(CSRF_COOKIE, t.csrfToken, {
      ...base,
      httpOnly: false,
      path: "/",
      maxAge: t.refreshMaxAgeSeconds,
    });
}

function clearSessionCookies(reply: FastifyReply, secure: boolean): void {
  const base = { secure, sameSite: "lax" as const };
  void reply
    .clearCookie(ACCESS_COOKIE, { ...base, path: "/" })
    .clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_COOKIE_PATH })
    .clearCookie(CSRF_COOKIE, { ...base, path: "/" });
}

const clientOf = (req: { ip: string; headers: { "user-agent"?: string } }) => ({
  ip: req.ip,
  userAgent: req.headers["user-agent"] ?? null,
});

const csrfHeaderOf = (value: string | string[] | undefined) =>
  typeof value === "string" ? value : undefined;

/** Mounted at /admin/auth. Public (login) or self-authenticating (refresh, logout). */
export const authRoutes: FastifyPluginAsyncZod = async (app) => {
  const auth = authServiceFor(app);
  const secure = app.env.COOKIE_SECURE;
  const errors = { 401: errorEnvelopeSchema, 403: errorEnvelopeSchema, 429: errorEnvelopeSchema };

  app.post(
    "/login",
    {
      onRequest: requireAllowedOrigin,
      ...loginRateLimit(),
      schema: {
        tags: ["admin-auth"],
        summary: "Sign in. Sets ska_at, ska_rt and ska_csrf cookies.",
        body: loginBody,
        response: { 200: loginResponse, ...errors },
      },
    },
    async (req, reply) => {
      const session = await auth.login(req.body, clientOf(req));
      setSessionCookies(reply, secure, session);
      return ok({ user: session.user, csrfToken: session.csrfToken });
    },
  );

  app.post(
    "/refresh",
    {
      onRequest: requireAllowedOrigin,
      schema: {
        tags: ["admin-auth"],
        summary: "Rotate the refresh token. Returns a fresh CSRF token (send it in x-csrf-token).",
        response: { 200: refreshResponse, ...errors },
      },
    },
    async (req, reply) => {
      try {
        const session = await auth.refresh(
          {
            refreshToken: req.cookies[REFRESH_COOKIE],
            csrfCookie: req.cookies[CSRF_COOKIE],
            csrfHeader: csrfHeaderOf(req.headers[CSRF_HEADER]),
          },
          clientOf(req),
        );
        setSessionCookies(reply, secure, session);
        return ok({ csrfToken: session.csrfToken });
      } catch (err) {
        // A rejected refresh must not leave stale cookies behind (401 only, not a CSRF 403).
        if (err instanceof AppError && err.status === 401) {
          clearSessionCookies(reply, secure);
        }
        throw err;
      }
    },
  );

  app.post(
    "/logout",
    {
      onRequest: requireAllowedOrigin,
      schema: {
        tags: ["admin-auth"],
        summary: "Revoke the session and clear cookies.",
        response: { 204: z.null(), ...errors },
      },
    },
    async (req, reply) => {
      await auth.logout({
        refreshToken: req.cookies[REFRESH_COOKIE],
        csrfCookie: req.cookies[CSRF_COOKIE],
        csrfHeader: csrfHeaderOf(req.headers[CSRF_HEADER]),
      });
      clearSessionCookies(reply, secure);
      return reply.code(204).send(null);
    },
  );
};

/** GET /admin/me (mounted inside the admin scope, so already authenticated). */
export const meRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/me",
    {
      schema: {
        tags: ["admin-auth"],
        summary: "The signed-in admin",
        response: { 200: meResponse, 401: errorEnvelopeSchema },
      },
    },
    async (req) => {
      const { id, email, role } = principalOf(req);
      return ok({ id, email, role });
    },
  );
};
