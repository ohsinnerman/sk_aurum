import type { FastifyPluginAsync } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { buildApp } from "../app.js";
import { createNodePrisma } from "../db/node.js";
import { AppError, conflict } from "../lib/errors.js";
import { createTestApp, errBody, testEnv, type TestApp } from "../test-utils/app.js";
import { loginRateLimit, routeLimit } from "./rate-limit.js";

/** Test-only routes that exercise the plugins. */
const testRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  app.post(
    "/_t/validate",
    {
      schema: {
        body: z.object({ name: z.string().min(2), age: z.number().int().optional() }),
        response: { 200: z.object({ data: z.object({ name: z.string() }) }) },
      },
    },
    async (req) => ({ data: { name: req.body.name } }),
  );
  app.get(
    "/_t/query",
    { schema: { querystring: z.object({ n: z.coerce.number().int().min(1) }) } },
    async (req) => ({
      data: req.query.n,
    }),
  );
  app.get("/_t/boom", async () => {
    throw new Error("secret connection string postgres://user:pw@db");
  });
  app.get("/_t/app-error", async () => {
    throw conflict("Slug already exists", { field: "slug" });
  });
  app.get("/_t/forbidden", async () => {
    throw new AppError("FORBIDDEN", "nope");
  });
  app.get(
    "/_t/bad-response",
    { schema: { response: { 200: z.object({ data: z.string() }) } } },
    // @ts-expect-error deliberately violates the response schema
    async () => ({ data: 123 }),
  );
  app.post(
    "/_t/login",
    { ...loginRateLimit(), schema: { body: z.object({ email: z.string() }) } },
    async () => ({
      data: "ok",
    }),
  );
  app.get("/_t/limited", routeLimit({ max: 1, timeWindow: "1 minute" }), async () => ({
    data: "ok",
  }));
};

let t: TestApp;
afterEach(async () => {
  await t?.close();
});

const origin = "http://localhost:3000";

describe("error handler", () => {
  it("maps zod body errors to 400 VALIDATION_ERROR with field details", async () => {
    t = await createTestApp({ extraPlugins: [testRoutes] });
    const res = await t.app.inject({
      method: "POST",
      url: "/_t/validate",
      payload: { name: "x", age: "old" },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json<{
      error: {
        code: string;
        message: string;
        details: Array<{ field: string; in: string }>;
        requestId: string;
      };
    }>();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.requestId).toBe(res.headers["x-request-id"]);
    const fields = body.error.details.map((d) => d.field).sort();
    expect(fields).toEqual(["age", "name"]);
    expect(body.error.details[0]?.in).toBe("body");
  });

  it("validates query strings and accepts valid input", async () => {
    t = await createTestApp({ extraPlugins: [testRoutes] });
    const bad = await t.app.inject({ method: "GET", url: "/_t/query?n=0" });
    expect(bad.statusCode).toBe(400);
    expect(errBody(bad).error.details).toMatchObject([{ in: "querystring", field: "n" }]);
    const good = await t.app.inject({ method: "GET", url: "/_t/query?n=3" });
    expect(good.json()).toEqual({ data: 3 });
  });

  it("returns 400 for malformed JSON", async () => {
    t = await createTestApp({ extraPlugins: [testRoutes] });
    const res = await t.app.inject({
      method: "POST",
      url: "/_t/validate",
      headers: { "content-type": "application/json" },
      payload: "{not json",
    });
    expect(res.statusCode).toBe(400);
    expect(errBody(res).error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 415 for an unsupported content type", async () => {
    t = await createTestApp({ extraPlugins: [testRoutes] });
    const res = await t.app.inject({
      method: "POST",
      url: "/_t/validate",
      headers: { "content-type": "application/x-weird" },
      payload: "abc",
    });
    expect(res.statusCode).toBe(415);
    expect(errBody(res).error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  it("returns 404 NOT_FOUND for unknown routes", async () => {
    t = await createTestApp();
    const res = await t.app.inject({ method: "GET", url: "/api/v1/does-not-exist?x=1" });
    expect(res.statusCode).toBe(404);
    const body = errBody(res);
    expect(body.error).toMatchObject({
      code: "NOT_FOUND",
      message: "Route GET /api/v1/does-not-exist not found",
    });
    expect(body.error.requestId).toBeTruthy();
  });

  it("returns 413 PAYLOAD_TOO_LARGE for bodies over 1 MB", async () => {
    t = await createTestApp({ extraPlugins: [testRoutes] });
    const res = await t.app.inject({
      method: "POST",
      url: "/_t/validate",
      payload: { name: "x".repeat(1024 * 1024 + 10) },
    });
    expect(res.statusCode).toBe(413);
    expect(errBody(res).error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("maps AppError and keeps its details", async () => {
    t = await createTestApp({ extraPlugins: [testRoutes] });
    const res = await t.app.inject({ method: "GET", url: "/_t/app-error" });
    expect(res.statusCode).toBe(409);
    expect(errBody(res).error).toMatchObject({
      code: "CONFLICT",
      message: "Slug already exists",
      details: { field: "slug" },
    });
    const f = await t.app.inject({ method: "GET", url: "/_t/forbidden" });
    expect(f.statusCode).toBe(403);
    expect(errBody(f).error).not.toHaveProperty("details");
  });

  it("hides internal error details in production", async () => {
    t = await createTestApp({
      extraPlugins: [testRoutes],
      env: { NODE_ENV: "production", COOKIE_SECURE: "true", LOG_LEVEL: "silent" },
    });
    for (const url of ["/_t/boom", "/_t/bad-response"]) {
      const res = await t.app.inject({ method: "GET", url });
      expect(res.statusCode).toBe(500);
      expect(errBody(res).error).toMatchObject({
        code: "INTERNAL",
        message: "Internal server error",
      });
      expect(errBody(res).error).not.toHaveProperty("details");
      expect(res.body).not.toContain("postgres://");
      expect(res.body).not.toContain("stack");
      expect(res.body).not.toContain("123");
    }
  });

  it("shows the error message to developers outside production", async () => {
    t = await createTestApp({
      extraPlugins: [testRoutes],
      env: { NODE_ENV: "development", LOG_LEVEL: "silent" },
    });
    const res = await t.app.inject({ method: "GET", url: "/_t/boom" });
    expect(res.statusCode).toBe(500);
    expect(errBody(res).error.details).toMatchObject({
      message: expect.stringContaining("secret connection string") as unknown,
    });
  });
});

describe("rate limiting", () => {
  it("applies the global limit and answers 429 RATE_LIMITED in the envelope", async () => {
    t = await createTestApp({ globalRateLimit: { max: 2, timeWindow: "1 minute" } });
    const a = await t.app.inject({ method: "GET", url: "/api/v1/health" });
    await t.app.inject({ method: "GET", url: "/api/v1/health" });
    const c = await t.app.inject({ method: "GET", url: "/api/v1/health" });
    expect(a.statusCode).toBe(200);
    expect(a.headers["x-ratelimit-limit"]).toBe("2");
    expect(c.statusCode).toBe(429);
    expect(errBody(c).error).toMatchObject({ code: "RATE_LIMITED" });
    expect(errBody(c).error.requestId).toBeTruthy();
    expect(c.headers["retry-after"]).toBeDefined();
  });

  it("supports per-route limits", async () => {
    t = await createTestApp({ extraPlugins: [testRoutes] });
    expect((await t.app.inject({ method: "GET", url: "/_t/limited" })).statusCode).toBe(200);
    expect((await t.app.inject({ method: "GET", url: "/_t/limited" })).statusCode).toBe(429);
  });

  it("keys the login limit by IP and email (5 per 15 minutes)", async () => {
    t = await createTestApp({ extraPlugins: [testRoutes] });
    const login = (email: string) =>
      t.app.inject({ method: "POST", url: "/_t/login", payload: { email } });
    for (let i = 0; i < 5; i++) expect((await login("Owner@Example.com")).statusCode).toBe(200);
    expect((await login("owner@example.com")).statusCode).toBe(429);
    // A different email from the same IP has its own budget.
    expect((await login("other@example.com")).statusCode).toBe(200);
  });
});

describe("security headers and CORS", () => {
  it("sets helmet headers and a strict CSP", async () => {
    t = await createTestApp();
    const res = await t.app.inject({ method: "GET", url: "/api/v1/health" });
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBeDefined();
    expect(res.headers["referrer-policy"]).toBe("no-referrer");
    expect(res.headers["content-security-policy"]).toContain("default-src 'none'");
    expect(res.headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(res.headers["cross-origin-resource-policy"]).toBe("cross-origin");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["strict-transport-security"]).toBeUndefined();
  });

  it("enables HSTS in production", async () => {
    t = await createTestApp({
      env: { NODE_ENV: "production", COOKIE_SECURE: "true", LOG_LEVEL: "silent" },
    });
    const res = await t.app.inject({ method: "GET", url: "/api/v1/health" });
    expect(res.headers["strict-transport-security"]).toContain("max-age=");
  });

  it("gives an allowed origin the CORS headers with credentials", async () => {
    t = await createTestApp();
    const res = await t.app.inject({ method: "GET", url: "/api/v1/health", headers: { origin } });
    expect(res.headers["access-control-allow-origin"]).toBe(origin);
    expect(res.headers["access-control-allow-credentials"]).toBe("true");
    expect(res.headers["access-control-expose-headers"]).toContain("X-Request-Id");
  });

  it("answers preflight for an allowed origin", async () => {
    t = await createTestApp();
    const res = await t.app.inject({
      method: "OPTIONS",
      url: "/api/v1/health",
      headers: {
        origin,
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type,idempotency-key",
      },
    });
    expect(res.statusCode).toBe(204);
    expect(res.headers["access-control-allow-origin"]).toBe(origin);
    expect(res.headers["access-control-allow-headers"]).toContain("Idempotency-Key");
  });

  it("gives a disallowed origin no CORS headers", async () => {
    t = await createTestApp();
    const res = await t.app.inject({
      method: "GET",
      url: "/api/v1/health",
      headers: { origin: "https://evil.example" },
    });
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
    expect(res.headers["access-control-allow-credentials"]).toBeUndefined();
    const pre = await t.app.inject({
      method: "OPTIONS",
      url: "/api/v1/health",
      headers: { origin: "https://evil.example", "access-control-request-method": "GET" },
    });
    expect(pre.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("adds no CORS headers when there is no Origin header", async () => {
    t = await createTestApp();
    const res = await t.app.inject({ method: "GET", url: "/api/v1/health" });
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("supports several configured origins", async () => {
    t = await createTestApp({ env: { CORS_ORIGINS: "https://a.example,https://b.example/" } });
    const res = await t.app.inject({
      method: "GET",
      url: "/api/v1/health",
      headers: { origin: "https://b.example" },
    });
    expect(res.headers["access-control-allow-origin"]).toBe("https://b.example");
  });
});

describe("request id", () => {
  it("generates a UUID when none is sent", async () => {
    t = await createTestApp();
    const res = await t.app.inject({ method: "GET", url: "/api/v1/health" });
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("echoes a well-formed incoming x-request-id, also on errors", async () => {
    t = await createTestApp();
    const res = await t.app.inject({
      method: "GET",
      url: "/nope",
      headers: { "x-request-id": "client-req-123" },
    });
    expect(res.headers["x-request-id"]).toBe("client-req-123");
    expect(errBody(res).error.requestId).toBe("client-req-123");
  });

  it("replaces malformed ids (log injection)", async () => {
    t = await createTestApp();
    const res = await t.app.inject({
      method: "GET",
      url: "/api/v1/health",
      headers: { "x-request-id": "bad id\twith spaces" },
    });
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe.skipIf(process.env.FASTIFY_LITE)("swagger", () => {
  it("serves OpenAPI 3 JSON generated from the zod schemas, and the UI", async () => {
    t = await createTestApp();
    const json = await t.app.inject({ method: "GET", url: "/docs/json" });
    expect(json.statusCode).toBe(200);
    const spec = json.json<{
      openapi: string;
      info: { title: string; version: string };
      paths: Record<string, unknown>;
    }>();
    expect(spec.openapi).toMatch(/^3\./);
    expect(spec.info.title).toBe("SK AURUM API");
    expect(spec.info.version).toBe("0.1.0");
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining(["/api/v1/health", "/api/v1/health/ready"]),
    );
    const ui = await t.app.inject({ method: "GET", url: "/docs/" });
    expect(ui.statusCode).toBe(200);
    expect(ui.headers["content-type"]).toContain("text/html");
  });
});

describe("db plugin", () => {
  it("disconnects a Prisma client it owns when the app closes", async () => {
    const env = testEnv();
    const app = await buildApp({
      env,
      prisma: createNodePrisma(env.DATABASE_URL),
      ownsPrisma: true,
    });
    await app.ready();
    const res = await app.inject({ method: "GET", url: "/api/v1/health/ready" });
    expect(res.statusCode).toBe(200);
    await app.close();
  });
});
