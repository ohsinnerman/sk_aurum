import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, type TestApp } from "../../src/test-utils/app.js";

interface Operation {
  tags?: string[];
  summary?: string;
  responses?: Record<string, unknown>;
}
type Spec = { paths: Record<string, Record<string, Operation>> };

// Real OpenAPI generation is Node-only; the Worker build ships no API docs.
describe.skipIf(process.env.FASTIFY_LITE)("OpenAPI document", () => {
  let t: TestApp;
  let spec: Spec;
  beforeAll(async () => {
    t = await createTestApp();
    spec = t.app.swagger() as unknown as Spec;
  });
  afterAll(async () => {
    await t.close();
  });

  const ops = () =>
    Object.entries(spec.paths).flatMap(([path, methods]) =>
      Object.entries(methods).map(([method, op]) => ({ path, method, op })),
    );

  it("documents every contract endpoint", () => {
    const have = new Set(ops().map(({ path, method }) => `${method.toUpperCase()} ${path}`));
    for (const route of [
      "GET /api/v1/health",
      "GET /api/v1/health/ready",
      "GET /api/v1/content",
      "GET /api/v1/categories",
      "GET /api/v1/categories/{slug}",
      "GET /api/v1/careers/openings",
      "POST /api/v1/enquiries",
      "POST /api/v1/careers/interest",
      "POST /api/v1/admin/auth/login",
      "POST /api/v1/admin/auth/refresh",
      "POST /api/v1/admin/auth/logout",
      "GET /api/v1/admin/me",
      "PUT /api/v1/admin/content/{key}",
      "POST /api/v1/admin/media",
      "GET /api/v1/admin/enquiries/export.csv",
      "DELETE /api/v1/admin/enquiries/by-email",
      "POST /api/v1/admin/publish",
      "GET /api/v1/admin/settings",
      "GET /api/v1/admin/users",
      "GET /api/v1/admin/audit",
    ]) {
      expect(have, route).toContain(route);
    }
  });

  it("gives every operation a tag, a summary and a documented success response", () => {
    expect(ops().length).toBeGreaterThan(50);
    for (const { path, method, op } of ops()) {
      const label = `${method.toUpperCase()} ${path}`;
      expect(op.tags?.length, `${label} tags`).toBeGreaterThan(0);
      expect(op.summary, `${label} summary`).toBeTruthy();
      const codes = Object.keys(op.responses ?? {});
      expect(
        codes.some((c) => /^2\d\d$/.test(c)) || codes.includes("200"),
        `${label} has a 2xx response`,
      ).toBe(true);
    }
  });

  it("serves the spec and the UI", async () => {
    const json = await t.app.inject({ method: "GET", url: "/docs/json" });
    expect(json.statusCode).toBe(200);
    expect(json.json<{ openapi: string }>().openapi).toBe("3.0.3");
    expect((await t.app.inject({ method: "GET", url: "/docs" })).statusCode).toBe(200);
  });
});
