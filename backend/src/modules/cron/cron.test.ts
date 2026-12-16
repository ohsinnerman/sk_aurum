import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, type TestApp } from "../../test-utils/app.js";

const SECRET = "cron-secret-0123456789abcdef";
const url = "/api/v1/internal/cron/retention";

describe("GET /internal/cron/retention", () => {
  let t: TestApp;
  let noSecret: TestApp;
  beforeAll(async () => {
    t = await createTestApp({ env: { CRON_SECRET: SECRET } });
    noSecret = await createTestApp();
  });
  afterAll(async () => {
    await noSecret.close();
    await t.close();
  });

  it("401s without credentials", async () => {
    const res = await t.app.inject({ method: "GET", url });
    expect(res.statusCode).toBe(401);
  });

  it("401s with a wrong secret (including a different length)", async () => {
    for (const authorization of [`Bearer ${SECRET}x`, "Bearer nope", `Basic ${SECRET}`, SECRET]) {
      const res = await t.app.inject({ method: "GET", url, headers: { authorization } });
      expect(res.statusCode).toBe(401);
    }
  });

  it("401s when CRON_SECRET is not configured, even for an empty bearer", async () => {
    const res = await noSecret.app.inject({
      method: "GET",
      url,
      headers: { authorization: "Bearer " },
    });
    expect(res.statusCode).toBe(401);
  });

  it("runs retention and returns the counts with the right secret", async () => {
    const res = await t.app.inject({
      method: "GET",
      url,
      headers: { authorization: `Bearer ${SECRET}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      data: { enquiries: 0, careerInterests: 0, idempotencyRecords: 0, refreshTokens: 0 },
    });
    expect(await t.prisma.auditLog.count({ where: { action: "retention.run" } })).toBe(1);
  });

  it("is not listed in the public OpenAPI document", async () => {
    const res = await t.app.inject({ method: "GET", url: "/docs/json" });
    expect(Object.keys(res.json<{ paths: object }>().paths)).not.toContain(url);
  });
});
