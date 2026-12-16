import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, errBody, seedTestData, type TestApp } from "../../test-utils/app.js";
import { adminRequest, signIn, type Session } from "../../test-utils/auth.js";
import { CONTENT_KEYS } from "./content.keys.js";

interface PublicContent {
  data: {
    blocks: Record<string, unknown>;
    settings: Record<string, unknown>;
    publishedAt: string | null;
  };
}

describe("content", () => {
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

  describe("GET /content", () => {
    it("returns blocks, settings and publishedAt with cache headers and a weak ETag", async () => {
      const res = await t.app.inject({ method: "GET", url: "/api/v1/content" });
      expect(res.statusCode).toBe(200);
      const body = res.json<PublicContent>();
      expect(Object.keys(body.data.blocks)).toEqual(Object.keys(CONTENT_KEYS));
      expect(body.data.blocks["home.hero.headline"]).toBe("Quality Products for Every Lifestyle");
      expect(body.data.settings).toMatchObject({
        brandName: "SK AURUM",
        phone: "+91 9380658749",
        whatsappNumber: "919380658749",
        social: { instagram: "", facebook: "", youtube: "", linkedin: "", x: "" },
        analyticsEnabled: false,
      });
      expect(body.data.publishedAt).toBeNull();
      expect(res.headers["cache-control"]).toBe("public, max-age=60, stale-while-revalidate=300");
      expect(res.headers.etag).toMatch(/^W\/"[A-Za-z0-9_-]+"$/);
    });

    it("answers 304 to a matching If-None-Match and 200 to a stale one", async () => {
      const first = await t.app.inject({ method: "GET", url: "/api/v1/content" });
      const etag = String(first.headers.etag);
      const same = await t.app.inject({
        method: "GET",
        url: "/api/v1/content",
        headers: { "if-none-match": etag },
      });
      expect(same.statusCode).toBe(304);
      expect(same.body).toBe("");
      expect(same.headers.etag).toBe(etag);
      const list = await t.app.inject({
        method: "GET",
        url: "/api/v1/content",
        headers: { "if-none-match": `"other", ${etag}` },
      });
      expect(list.statusCode).toBe(304);
      const star = await t.app.inject({
        method: "GET",
        url: "/api/v1/content",
        headers: { "if-none-match": "*" },
      });
      expect(star.statusCode).toBe(304);
      const stale = await t.app.inject({
        method: "GET",
        url: "/api/v1/content",
        headers: { "if-none-match": 'W/"stale"' },
      });
      expect(stale.statusCode).toBe(200);
    });

    it("serves from the LRU until an admin write clears it", async () => {
      await t.app.inject({ method: "GET", url: "/api/v1/content" });
      // Out-of-band DB edit: invisible while cached.
      await t.prisma.contentBlock.update({
        where: { key: "vision" },
        data: { value: "Changed behind the cache" },
      });
      const cached = await t.app.inject({ method: "GET", url: "/api/v1/content" });
      expect(cached.json<PublicContent>().data.blocks.vision).not.toBe("Changed behind the cache");

      const put = await adminRequest(t, editor)("PUT", "/content/mission", {
        value: "A new mission.",
      });
      expect(put.statusCode).toBe(200);
      const fresh = await t.app.inject({ method: "GET", url: "/api/v1/content" });
      const blocks = fresh.json<PublicContent>().data.blocks;
      expect(blocks.mission).toBe("A new mission.");
      expect(blocks.vision).toBe("Changed behind the cache");
      expect(fresh.headers.etag).not.toBe(cached.headers.etag);
    });

    it("is 503 when settings were never seeded", async () => {
      await t.prisma.siteSetting.deleteMany();
      t.app.cache.clear();
      const res = await t.app.inject({ method: "GET", url: "/api/v1/content" });
      expect(res.statusCode).toBe(503);
      expect(errBody(res).error.code).toBe("UNAVAILABLE");
    });

    it("reports publishedAt after a publish", async () => {
      await t.prisma.siteSetting.update({
        where: { id: "singleton" },
        data: { lastPublishedAt: new Date("2026-01-01T00:00:00Z") },
      });
      t.app.cache.clear();
      const res = await t.app.inject({ method: "GET", url: "/api/v1/content" });
      expect(res.json<PublicContent>().data.publishedAt).toBe("2026-01-01T00:00:00.000Z");
    });

    it("lists unknown stored keys last on the public endpoint", async () => {
      await t.prisma.contentBlock.create({ data: { key: "zz.extra", value: "x" } });
      t.app.cache.clear();
      const keys = Object.keys(
        (await t.app.inject({ method: "GET", url: "/api/v1/content" })).json<PublicContent>().data
          .blocks,
      );
      expect(keys[keys.length - 1]).toBe("zz.extra");
    });
  });

  describe("admin content", () => {
    it("requires authentication", async () => {
      expect((await t.app.inject({ method: "GET", url: "/api/v1/admin/content" })).statusCode).toBe(
        401,
      );
      expect(
        (await t.app.inject({ method: "GET", url: "/api/v1/admin/content/vision" })).statusCode,
      ).toBe(401);
      const put = await t.app.inject({
        method: "PUT",
        url: "/api/v1/admin/content/vision",
        payload: { value: "x" },
      });
      expect(put.statusCode).toBe(401);
    });

    it("lists known blocks in contract order with their kind", async () => {
      const res = await adminRequest(t, owner)("GET", "/content");
      expect(res.statusCode).toBe(200);
      const rows = res.json<{ data: Array<{ key: string; kind: string }> }>().data;
      expect(rows.map((r) => r.key)).toEqual(Object.keys(CONTENT_KEYS));
      expect(rows.find((r) => r.key === "futurePlans.steps")?.kind).toBe("steps");
      expect(rows.find((r) => r.key === "home.marquee")?.kind).toBe("list");
    });

    it("reads one block, 404s on unknown or not-yet-created keys", async () => {
      const ok = await adminRequest(t, owner)("GET", "/content/vision");
      expect(ok.statusCode).toBe(200);
      expect(ok.json<{ data: { value: string } }>().data.value).toContain("trusted");
      expect((await adminRequest(t, owner)("GET", "/content/not.a.key")).statusCode).toBe(404);
      await t.prisma.contentBlock.delete({ where: { key: "vision" } });
      expect((await adminRequest(t, owner)("GET", "/content/vision")).statusCode).toBe(404);
    });

    it("updates text, strips raw HTML and writes an audit row with a diff", async () => {
      const res = await adminRequest(t, editor)("PUT", "/content/home.hero.headline", {
        value: "  Hello <b>World</b><script>alert(1)</script> ",
      });
      expect(res.statusCode).toBe(200);
      expect(res.json<{ data: { value: string; updatedBy: string } }>().data).toMatchObject({
        value: "Hello World",
        updatedBy: editor.userId,
      });
      const audit = await t.prisma.auditLog.findFirstOrThrow({
        where: { action: "content.update" },
      });
      expect(audit).toMatchObject({
        actorEmail: "ed@example.com",
        entity: "ContentBlock",
        entityId: "home.hero.headline",
      });
      expect(audit.diff).toEqual({
        value: { from: "Quality Products for Every Lifestyle", to: "Hello World" },
      });
    });

    it("keeps Markdown syntax but strips HTML from markdown blocks", async () => {
      const res = await adminRequest(t, owner)("PUT", "/content/about.body", {
        value:
          "## Heading\n\n- one\n- **two**\n\n<img src=x onerror=alert(1)>Plain <iframe src=//evil></iframe>text",
      });
      expect(res.statusCode).toBe(200);
      const value = res.json<{ data: { value: string } }>().data.value;
      expect(value).toContain("## Heading");
      expect(value).toContain("- **two**");
      expect(value).not.toMatch(/<(img|iframe)/i);
      expect(value).not.toContain("onerror");
    });

    it("validates the value type per key", async () => {
      const put = (key: string, value: unknown) =>
        adminRequest(t, owner)("PUT", `/content/${key}`, { value });
      for (const [key, value] of [
        ["vision", ["not", "a", "string"]],
        ["vision", ""],
        ["vision", "<b></b>"],
        ["home.marquee", "just a string"],
        ["home.marquee", []],
        ["home.marquee", [1, 2]],
        ["futurePlans.steps", [{ title: "No body" }]],
        ["futurePlans.steps", [{ title: "T", body: "B", extra: 1 }]],
        ["futurePlans.steps", "text"],
        ["privacy.updatedAt", "yesterday"],
        ["privacy.updatedAt", "2026-13-45"],
        ["home.hero.eyebrow", "x".repeat(500)],
      ] as const) {
        const res = await put(key, value);
        expect(res.statusCode, `${key} ${JSON.stringify(value).slice(0, 30)}`).toBe(400);
        expect(errBody(res).error.code).toBe("VALIDATION_ERROR");
      }
      const missing = await adminRequest(t, owner)("PUT", "/content/vision", {});
      expect(missing.statusCode).toBe(400);
    });

    it("accepts valid lists, steps and dates", async () => {
      const put = (key: string, value: unknown) =>
        adminRequest(t, owner)("PUT", `/content/${key}`, { value });
      const list = await put("home.marquee", ["ONE", "<i>TWO</i>"]);
      expect(list.json<{ data: { value: string[] } }>().data.value).toEqual(["ONE", "TWO"]);
      const steps = await put("futurePlans.steps", [{ title: "A", body: "B" }]);
      expect(steps.statusCode).toBe(200);
      expect((await put("privacy.updatedAt", "2027-01-31")).statusCode).toBe(200);
      expect((await put("privacy.updatedAt", "2027-01-31T10:00:00Z")).statusCode).toBe(200);
    });

    it("404s on an unknown key and creates a known block that is missing", async () => {
      expect(
        (await adminRequest(t, owner)("PUT", "/content/made.up", { value: "x" })).statusCode,
      ).toBe(404);
      expect(
        (await adminRequest(t, owner)("PUT", "/content/constructor", { value: "x" })).statusCode,
      ).toBe(404);
      await t.prisma.contentBlock.delete({ where: { key: "mission" } });
      const res = await adminRequest(t, owner)("PUT", "/content/mission", { value: "Recreated" });
      expect(res.statusCode).toBe(200);
      const audit = await t.prisma.auditLog.findFirstOrThrow({ where: { entityId: "mission" } });
      expect(audit.diff).toEqual({ value: { from: null, to: "Recreated" } });
    });

    it("rejects a write without a CSRF token", async () => {
      const res = await t.app.inject({
        method: "PUT",
        url: "/api/v1/admin/content/vision",
        headers: { cookie: owner.cookieHeader() },
        payload: { value: "x" },
      });
      expect(res.statusCode).toBe(403);
    });
  });
});
