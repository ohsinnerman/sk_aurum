import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MIN_FILL_MS } from "../../lib/antispam.js";
import { createTestApp, seedTestData, TEST_NOW, type TestApp } from "../../test-utils/app.js";

const waitUntil = vi.hoisted(() => vi.fn());
vi.mock("@vercel/functions", () => ({ waitUntil }));

const body = {
  name: "Asha Rao",
  email: "asha@example.com",
  phone: "+91 98765 43210",
  categorySlug: "electronics",
  message: "I would like to know more about your electronics range.",
  consentAck: true,
  website: "",
  startedAt: Date.parse(TEST_NOW) - MIN_FILL_MS - 5000,
};

describe("mail delivery on Vercel", () => {
  let t: TestApp;
  beforeEach(async () => {
    waitUntil.mockClear();
    t = await createTestApp();
    await seedTestData(t.prisma);
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await t.close();
  });

  it("hands mail delivery to waitUntil on Vercel, after the enquiry is saved", async () => {
    vi.stubEnv("VERCEL", "1");
    const res = await t.app.inject({ method: "POST", url: "/api/v1/enquiries", payload: body });
    expect(res.statusCode).toBe(201);
    expect(waitUntil).toHaveBeenCalledTimes(1);
    expect(await t.prisma.enquiry.count()).toBe(1);
    await waitUntil.mock.calls[0]?.[0];
    expect(t.mailer.sent.length).toBe(2);
  });

  it("does not use waitUntil off Vercel", async () => {
    const res = await t.app.inject({ method: "POST", url: "/api/v1/enquiries", payload: body });
    expect(res.statusCode).toBe(201);
    expect(waitUntil).not.toHaveBeenCalled();
  });
});
