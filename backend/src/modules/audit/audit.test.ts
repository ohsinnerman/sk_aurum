import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixedClock } from "../../lib/clock.js";
import { createTestApp, TEST_NOW, type TestApp } from "../../test-utils/app.js";
import { adminRequest, signIn, type Session } from "../../test-utils/auth.js";
import { createAuditService } from "./audit.service.js";

describe("audit", () => {
  let t: TestApp;
  let owner: Session;
  let editor: Session;
  beforeEach(async () => {
    t = await createTestApp();
    owner = await signIn(t);
    editor = await signIn(t, { role: "EDITOR", email: "ed@example.com" });
    for (let i = 0; i < 5; i += 1) {
      await t.prisma.auditLog.create({
        data: {
          action: i % 2 ? "x.odd" : "x.even",
          entity: i < 3 ? "Thing" : "Other",
          createdAt: new Date(Date.parse(TEST_NOW) + i * 1000),
        },
      });
    }
  });
  afterEach(async () => {
    await t.close();
  });

  it("is OWNER only", async () => {
    expect((await t.app.inject({ method: "GET", url: "/api/v1/admin/audit" })).statusCode).toBe(
      401,
    );
    expect((await adminRequest(t, editor)("GET", "/audit")).statusCode).toBe(403);
  });

  it("lists newest first with pagination and filters", async () => {
    const run = adminRequest(t, owner);
    const page = await run("GET", "/audit?entity=Thing&pageSize=2");
    const body = page.json<{ data: Array<{ action: string; createdAt: string }>; meta: unknown }>();
    expect(body.meta).toEqual({ page: 1, pageSize: 2, total: 3 });
    expect(body.data.map((r) => r.createdAt)).toEqual([
      new Date(Date.parse(TEST_NOW) + 2000).toISOString(),
      new Date(Date.parse(TEST_NOW) + 1000).toISOString(),
    ]);
    const byAction = await run("GET", "/audit?action=x.odd");
    expect(byAction.json<{ meta: { total: number } }>().meta.total).toBe(2);
    expect((await run("GET", "/audit?pageSize=500")).statusCode).toBe(400);
    const all = await run("GET", "/audit?pageSize=100");
    expect(
      all.json<{ data: Array<{ action: string }> }>().data.some((r) => r.action === "auth.login"),
    ).toBe(true);
  });
});

describe("audit service", () => {
  it("never throws when the audit write fails", async () => {
    const log = { error: vi.fn() };
    const service = createAuditService(
      { create: vi.fn().mockRejectedValue(new Error("db down")), list: vi.fn() },
      fixedClock(TEST_NOW),
      log,
    );
    await expect(
      service.record({ actor: null, action: "a", entity: "E" }),
    ).resolves.toBeUndefined();
    expect(log.error).toHaveBeenCalled();
  });
});
