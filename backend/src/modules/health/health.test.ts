import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { createTestApp, type TestApp } from "../../test-utils/app.js";
import { createHealthService } from "./health.service.js";

describe("health routes", () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await createTestApp();
  });
  afterEach(async () => {
    await t.close();
  });

  it("GET /api/v1/health returns ok", async () => {
    const res = await t.app.inject({ method: "GET", url: "/api/v1/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ data: { status: "ok" } });
  });

  it("GET /api/v1/health/ready checks the database", async () => {
    const res = await t.app.inject({ method: "GET", url: "/api/v1/health/ready" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ data: { status: "ok", db: "ok" } });
  });
});

describe("health readiness when the database is down", () => {
  it("returns 503 UNAVAILABLE in the error envelope", async () => {
    const failing = {
      $queryRaw: vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED 10.0.0.5:5432")),
    } as unknown as PrismaClient;
    const t = await createTestApp({ prisma: failing });
    try {
      const res = await t.app.inject({ method: "GET", url: "/api/v1/health/ready" });
      expect(res.statusCode).toBe(503);
      const body = res.json<{ error: { code: string; message: string; requestId: string } }>();
      expect(body.error.code).toBe("UNAVAILABLE");
      expect(body.error.requestId).toBeTruthy();
      expect(res.body).not.toContain("ECONNREFUSED");
      // Liveness must not depend on the database.
      const live = await t.app.inject({ method: "GET", url: "/api/v1/health" });
      expect(live.statusCode).toBe(200);
    } finally {
      await t.close();
    }
  });
});

describe("health service", () => {
  it("reports ready when ping succeeds and unavailable when it throws", async () => {
    await expect(createHealthService({ ping: async () => {} }).readiness()).resolves.toEqual({
      status: "ok",
      db: "ok",
    });
    await expect(
      createHealthService({ ping: () => Promise.reject(new Error("x")) }).readiness(),
    ).rejects.toMatchObject({ code: "UNAVAILABLE", status: 503 });
    expect(createHealthService({ ping: async () => {} }).liveness()).toEqual({ status: "ok" });
  });
});
