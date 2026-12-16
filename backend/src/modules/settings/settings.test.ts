import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, errBody, seedTestData, type TestApp } from "../../test-utils/app.js";
import { adminRequest, signIn, type Session } from "../../test-utils/auth.js";

const valid = (over: Record<string, unknown> = {}) => ({
  phone: "+91 98765 43210",
  email: "Hello@Brand.example",
  whatsappNumber: "919876543210",
  social: {
    instagram: "https://instagram.com/skaurum",
    facebook: "",
    youtube: "",
    linkedin: "",
    x: "",
  },
  companySuffix: "Pvt. Ltd.",
  analyticsEnabled: true,
  ...over,
});

describe("settings", () => {
  let t: TestApp;
  let owner: Session;
  let editor: Session;
  beforeEach(async () => {
    t = await createTestApp();
    await seedTestData(t.prisma);
    owner = await signIn(t);
    editor = await signIn(t, { role: "EDITOR", email: "ed@example.com" });
  });
  afterEach(async () => {
    await t.close();
  });

  it("is OWNER only and needs authentication", async () => {
    expect((await t.app.inject({ method: "GET", url: "/api/v1/admin/settings" })).statusCode).toBe(
      401,
    );
    const get = await adminRequest(t, editor)("GET", "/settings");
    expect(get.statusCode).toBe(403);
    expect(errBody(get).error.code).toBe("FORBIDDEN");
    expect((await adminRequest(t, editor)("PUT", "/settings", valid())).statusCode).toBe(403);
    const noCsrf = await t.app.inject({
      method: "PUT",
      url: "/api/v1/admin/settings",
      headers: { cookie: owner.cookieHeader() },
      payload: valid(),
    });
    expect(noCsrf.statusCode).toBe(403);
  });

  it("reads and updates settings, clearing the public cache and auditing the diff", async () => {
    const run = adminRequest(t, owner);
    const before = await run("GET", "/settings");
    expect(before.json<{ data: { phone: string; brandName: string } }>().data).toMatchObject({
      phone: "+91 9380658749",
      brandName: "SK AURUM",
    });
    await t.app.inject({ method: "GET", url: "/api/v1/content" });

    const res = await run("PUT", "/settings", valid({ companySuffix: "Pvt. <b>Ltd.</b>" }));
    expect(res.statusCode).toBe(200);
    expect(res.json<{ data: Record<string, unknown> }>().data).toMatchObject({
      email: "hello@brand.example",
      companySuffix: "Pvt. Ltd.",
      analyticsEnabled: true,
      social: { instagram: "https://instagram.com/skaurum" },
    });
    const pub = await t.app.inject({ method: "GET", url: "/api/v1/content" });
    expect(pub.json<{ data: { settings: { phone: string } } }>().data.settings.phone).toBe(
      "+91 98765 43210",
    );
    const audit = await t.prisma.auditLog.findFirstOrThrow({
      where: { action: "settings.update" },
    });
    expect(audit.diff).toMatchObject({
      phone: { from: "+91 9380658749", to: "+91 98765 43210" },
      analyticsEnabled: { from: false, to: true },
    });
  });

  it("validates every field", async () => {
    const run = adminRequest(t, owner);
    for (const over of [
      { phone: "abc" },
      { email: "nope" },
      { whatsappNumber: "+919876543210" },
      { whatsappNumber: "12345" },
      { social: { ...valid().social, instagram: "http://insecure.example" } },
      { social: { ...valid().social, x: "javascript:alert(1)" } },
      { social: { ...valid().social, facebook: "not a url" } },
      { companySuffix: "x".repeat(41) },
      { analyticsEnabled: "yes" },
    ]) {
      const res = await run("PUT", "/settings", valid(over));
      expect(res.statusCode, JSON.stringify(over).slice(0, 60)).toBe(400);
    }
    const partial = valid() as Record<string, unknown>;
    delete partial.phone;
    expect((await run("PUT", "/settings", partial)).statusCode).toBe(400);
  });

  it("creates the row on PUT when it is missing, and 404s on GET", async () => {
    await t.prisma.siteSetting.delete({ where: { id: "singleton" } });
    const run = adminRequest(t, owner);
    expect((await run("GET", "/settings")).statusCode).toBe(404);
    expect((await run("PUT", "/settings", valid())).statusCode).toBe(200);
    expect((await run("GET", "/settings")).statusCode).toBe(200);
  });
});
