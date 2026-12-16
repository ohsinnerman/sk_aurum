import { beforeEach, describe, expect, it, vi } from "vitest";
import { fixedClock } from "../lib/clock.js";
import { createTestApp, getTestPrisma, TEST_NOW, truncateAll } from "../test-utils/app.js";
import { monthsAgo, runRetention, startRetentionSchedule } from "./retention.js";

const prisma = getTestPrisma();
const now = new Date(TEST_NOW);
const log = { info: vi.fn(), error: vi.fn() };
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

describe("retention job", () => {
  beforeEach(async () => {
    await truncateAll(prisma);
    vi.clearAllMocks();
  });

  it("computes calendar-month cutoffs", () => {
    expect(monthsAgo(new Date("2026-01-15T10:00:00Z"), 24).toISOString()).toBe(
      "2024-01-15T10:00:00.000Z",
    );
  });

  it("deletes expired data only and audit-logs the counts", async () => {
    const mk = (createdAt: Date, email: string) => ({
      name: "N",
      email,
      message: "A long enough message",
      createdAt,
    });
    await prisma.enquiry.createMany({
      data: [
        mk(daysAgo(800), "old@example.com"),
        mk(daysAgo(740), "old2@example.com"),
        mk(daysAgo(700), "keep@example.com"),
        mk(daysAgo(1), "new@example.com"),
      ],
    });
    await prisma.careerInterest.createMany({
      data: [
        {
          name: "N",
          email: "o@example.com",
          roleInterest: "R",
          message: "A long enough message",
          createdAt: daysAgo(800),
        },
        {
          name: "N",
          email: "k@example.com",
          roleInterest: "R",
          message: "A long enough message",
          createdAt: daysAgo(10),
        },
      ],
    });
    await prisma.idempotencyRecord.createMany({
      data: [
        {
          key: "old-key-1",
          scope: "enquiry",
          responseJson: {},
          createdAt: new Date(now.getTime() - 25 * 3_600_000),
        },
        {
          key: "new-key-1",
          scope: "enquiry",
          responseJson: {},
          createdAt: new Date(now.getTime() - 23 * 3_600_000),
        },
      ],
    });
    const user = await prisma.adminUser.create({
      data: { email: "a@example.com", passwordHash: "x" },
    });
    const token = (hash: string, expiresAt: Date, revokedAt: Date | null) => ({
      userId: user.id,
      tokenHash: hash,
      familyId: "f",
      expiresAt,
      revokedAt,
    });
    await prisma.refreshToken.createMany({
      data: [
        token("expired-long", daysAgo(31), null),
        token("expired-recent", daysAgo(5), null),
        token("revoked-long", daysAgo(-5), daysAgo(40)),
        token("revoked-recent", daysAgo(-5), daysAgo(2)),
        token("active", daysAgo(-5), null),
      ],
    });

    const counts = await runRetention(prisma, {
      clock: fixedClock(TEST_NOW),
      enquiryRetentionMonths: 24,
      log,
    });
    expect(counts).toEqual({
      enquiries: 2,
      careerInterests: 1,
      idempotencyRecords: 1,
      refreshTokens: 2,
    });
    expect(
      (await prisma.enquiry.findMany({ orderBy: { email: "asc" } })).map((e) => e.email),
    ).toEqual(["keep@example.com", "new@example.com"]);
    expect(await prisma.careerInterest.count()).toBe(1);
    expect((await prisma.idempotencyRecord.findMany()).map((r) => r.key)).toEqual(["new-key-1"]);
    expect(
      (await prisma.refreshToken.findMany({ orderBy: { tokenHash: "asc" } })).map(
        (r) => r.tokenHash,
      ),
    ).toEqual(["active", "expired-recent", "revoked-recent"]);

    const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "retention.run" } });
    expect(audit.diff).toEqual({ ...counts, retentionMonths: 24 });
    expect(audit.actorId).toBeNull();
  });

  it("honours a shorter configured window", async () => {
    await prisma.enquiry.create({
      data: {
        name: "N",
        email: "e@example.com",
        message: "A long enough message",
        createdAt: daysAgo(100),
      },
    });
    const counts = await runRetention(prisma, {
      clock: fixedClock(TEST_NOW),
      enquiryRetentionMonths: 3,
      log,
    });
    expect(counts.enquiries).toBe(1);
  });

  it("is idle in tests: no timer is scheduled", async () => {
    const t = await createTestApp();
    expect(startRetentionSchedule(t.app)).toBeNull();
    await t.close();
  });

  it("schedules no timer on Vercel or with RETENTION_TIMER=false", async () => {
    for (const env of [{ VERCEL: "1" }, { RETENTION_TIMER: "false" }]) {
      const t = await createTestApp({ env: { NODE_ENV: "development", ...env } });
      expect(startRetentionSchedule(t.app)).toBeNull();
      await t.close();
    }
  });

  it("schedules an unref'd daily timer outside tests", async () => {
    let clearTimerLater: () => void = () => undefined;
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const t = await createTestApp({ env: { NODE_ENV: "development" } });
    try {
      const timer = startRetentionSchedule(t.app);
      expect(timer).not.toBeNull();
      if (timer) clearTimerLater = () => clearInterval(timer);
      expect(timer?.hasRef()).toBe(false);
      await vi.advanceTimersByTimeAsync(24 * 3_600_000);
      await vi.waitFor(async () => {
        expect(await prisma.auditLog.count({ where: { action: "retention.run" } })).toBe(1);
      });
    } finally {
      clearTimerLater();
      await t.close();
      vi.useRealTimers();
    }
  });

  it("logs, not throws, when a scheduled run fails", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    let timer: NodeJS.Timeout | null = null;
    const t = await createTestApp({ env: { NODE_ENV: "development" } });
    try {
      const spy = vi.spyOn(t.app.log, "error");
      vi.spyOn(t.prisma, "$transaction").mockRejectedValue(new Error("db down"));
      timer = startRetentionSchedule(t.app);
      await vi.advanceTimersByTimeAsync(24 * 3_600_000);
      await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    } finally {
      if (timer) clearInterval(timer);
      vi.restoreAllMocks();
      await t.close();
      vi.useRealTimers();
    }
  });
});
