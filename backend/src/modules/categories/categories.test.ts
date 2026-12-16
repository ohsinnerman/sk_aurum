import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, errBody, seedTestData, type TestApp } from "../../test-utils/app.js";
import { adminRequest, signIn, type Session } from "../../test-utils/auth.js";

interface Cat {
  id: string;
  slug: string;
  name: string;
  sortOrder: number;
  coverImage: { id: string } | null;
  items?: Array<{ slug: string; media: unknown[] }>;
  media?: Array<{ id: string }>;
  isPublished?: boolean;
  itemCount?: number;
}

async function addMedia(
  t: TestApp,
  over: { categoryId?: string; itemId?: string; sortOrder: number; alt?: string },
) {
  const m = await t.prisma.mediaAsset.create({
    data: {
      url: `http://localhost:4000/uploads/${over.sortOrder}-${Math.random().toString(16).slice(2)}.webp`,
      publicId: `k${over.sortOrder}${Math.random().toString(16).slice(2)}.webp`,
      alt: over.alt ?? "A photo",
      width: 640,
      height: 480,
      mimeType: "image/webp",
      bytes: 100,
      blurDataUrl: "data:image/webp;base64,AAAA",
    },
  });
  if (over.categoryId) {
    await t.prisma.categoryMedia.create({
      data: { categoryId: over.categoryId, mediaId: m.id, sortOrder: over.sortOrder },
    });
  }
  if (over.itemId) {
    await t.prisma.itemMedia.create({
      data: { itemId: over.itemId, mediaId: m.id, sortOrder: over.sortOrder },
    });
  }
  return m;
}

describe("categories", () => {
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

  describe("public", () => {
    it("lists published categories in order with null cover images", async () => {
      const res = await t.app.inject({ method: "GET", url: "/api/v1/categories" });
      expect(res.statusCode).toBe(200);
      const data = res.json<{ data: Cat[] }>().data;
      expect(data.map((c) => c.slug)).toEqual([
        "home-appliances",
        "beauty-personal-care",
        "electronics",
        "groceries-daily-essentials",
        "kitchen-household",
        "fashion-lifestyle",
      ]);
      expect(data.every((c) => c.coverImage === null)).toBe(true);
      expect(data[0]).toMatchObject({
        iconKey: "home-appliances",
        seoTitle: "Home Appliances | SK AURUM",
      });
      expect(res.headers["cache-control"]).toBe("public, max-age=60, stale-while-revalidate=300");
      const again = await t.app.inject({
        method: "GET",
        url: "/api/v1/categories",
        headers: { "if-none-match": String(res.headers.etag) },
      });
      expect(again.statusCode).toBe(304);
    });

    it("hides unpublished categories and uses the first gallery image as cover", async () => {
      const electronics = await t.prisma.category.findUniqueOrThrow({
        where: { slug: "electronics" },
      });
      await addMedia(t, { categoryId: electronics.id, sortOrder: 2, alt: "second" });
      const first = await addMedia(t, { categoryId: electronics.id, sortOrder: 1, alt: "first" });
      await t.prisma.category.update({
        where: { slug: "fashion-lifestyle" },
        data: { isPublished: false },
      });
      t.app.cache.clear();
      const list = (await t.app.inject({ method: "GET", url: "/api/v1/categories" })).json<{
        data: Cat[];
      }>().data;
      expect(list).toHaveLength(5);
      expect(list.find((c) => c.slug === "electronics")?.coverImage).toMatchObject({
        id: first.id,
        alt: "first",
        width: 640,
        height: 480,
      });
    });

    it("returns CategoryDetail with published items and ordered media", async () => {
      const cat = await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } });
      const m2 = await addMedia(t, { categoryId: cat.id, sortOrder: 2 });
      const m1 = await addMedia(t, { categoryId: cat.id, sortOrder: 1 });
      const live = await t.prisma.productItem.create({
        data: { categoryId: cat.id, name: "Phone", slug: "phone", description: "d", sortOrder: 2 },
      });
      await t.prisma.productItem.create({
        data: { categoryId: cat.id, name: "Early", slug: "early", description: "d", sortOrder: 1 },
      });
      await t.prisma.productItem.create({
        data: {
          categoryId: cat.id,
          name: "Draft",
          slug: "draft",
          description: "d",
          isPublished: false,
        },
      });
      await addMedia(t, { itemId: live.id, sortOrder: 1 });
      const res = await t.app.inject({ method: "GET", url: "/api/v1/categories/electronics" });
      expect(res.statusCode).toBe(200);
      const d = res.json<{ data: Cat }>().data;
      expect(d.media?.map((m) => m.id)).toEqual([m1.id, m2.id]);
      expect(d.coverImage?.id).toBe(m1.id);
      expect(d.items?.map((i) => i.slug)).toEqual(["early", "phone"]);
      expect(d.items?.[1]?.media).toHaveLength(1);
      expect(res.headers.etag).toBeTruthy();
    });

    it("404s for unknown or unpublished slugs and rejects malformed slugs", async () => {
      expect(
        (await t.app.inject({ method: "GET", url: "/api/v1/categories/nope" })).statusCode,
      ).toBe(404);
      await t.prisma.category.update({
        where: { slug: "electronics" },
        data: { isPublished: false },
      });
      const res = await t.app.inject({ method: "GET", url: "/api/v1/categories/electronics" });
      expect(res.statusCode).toBe(404);
      expect(errBody(res).error.code).toBe("NOT_FOUND");
      expect(
        (await t.app.inject({ method: "GET", url: "/api/v1/categories/Bad_Slug!" })).statusCode,
      ).toBe(400);
    });
  });

  describe("admin", () => {
    const run = (s: Session) => adminRequest(t, s);

    it("requires authentication and CSRF", async () => {
      expect(
        (await t.app.inject({ method: "GET", url: "/api/v1/admin/categories" })).statusCode,
      ).toBe(401);
      const res = await t.app.inject({
        method: "POST",
        url: "/api/v1/admin/categories",
        headers: { cookie: owner.cookieHeader() },
        payload: { name: "X", description: "d", iconKey: "electronics" },
      });
      expect(res.statusCode).toBe(403);
    });

    it("lists every category including unpublished ones with item counts", async () => {
      await t.prisma.category.update({
        where: { slug: "electronics" },
        data: { isPublished: false },
      });
      const res = await run(editor)("GET", "/categories");
      const body = res.json<{ data: Cat[]; meta: { total: number } }>();
      expect(body.data).toHaveLength(6);
      expect(body.meta.total).toBe(6);
      expect(body.data.find((c) => c.slug === "electronics")).toMatchObject({
        isPublished: false,
        itemCount: 0,
      });
      const one = await run(editor)("GET", `/categories/${body.data[0]?.id}`);
      expect(one.statusCode).toBe(200);
      expect((await run(editor)("GET", "/categories/missing")).statusCode).toBe(404);
    });

    it("creates a category (slug from the name, appended last) and audits it", async () => {
      const res = await run(editor)("POST", "/categories", {
        name: "Toys & <b>Games</b>",
        description: "Fun things",
        iconKey: "fashion-lifestyle",
        seoTitle: "Toys",
      });
      expect(res.statusCode).toBe(201);
      const created = res.json<{
        data: Cat & { seoTitle: string; seoDescription: string | null; isPublished: boolean };
      }>().data;
      expect(created).toMatchObject({
        slug: "toys-and-games",
        name: "Toys & Games",
        sortOrder: 7,
        seoTitle: "Toys",
        seoDescription: null,
        isPublished: true,
      });
      expect(await t.prisma.auditLog.count({ where: { action: "category.create" } })).toBe(1);
      // Public cache was cleared.
      const pub = (await t.app.inject({ method: "GET", url: "/api/v1/categories" })).json<{
        data: Cat[];
      }>().data;
      expect(pub.map((c) => c.slug)).toContain("toys-and-games");
    });

    it("validates create bodies and rejects duplicate slugs with 409", async () => {
      const bad = await run(owner)("POST", "/categories", {
        name: "A",
        description: "",
        iconKey: "not-an-icon",
      });
      expect(bad.statusCode).toBe(400);
      const emptyAfterClean = await run(owner)("POST", "/categories", {
        name: "<b></b>x",
        description: "d",
        iconKey: "electronics",
      });
      expect(emptyAfterClean.statusCode).toBe(400);
      const badSlug = await run(owner)("POST", "/categories", {
        name: "Fine",
        slug: "Bad Slug",
        description: "d",
        iconKey: "electronics",
      });
      expect(badSlug.statusCode).toBe(400);
      const dup = await run(owner)("POST", "/categories", {
        name: "Electronics",
        description: "d",
        iconKey: "electronics",
      });
      expect(dup.statusCode).toBe(409);
      expect(errBody(dup).error.code).toBe("CONFLICT");
    });

    it("updates fields, records a diff and clears the cache", async () => {
      const cat = await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } });
      await t.app.inject({ method: "GET", url: "/api/v1/categories" });
      const res = await run(editor)("PATCH", `/categories/${cat.id}`, {
        name: "Consumer Electronics",
        description: "New <i>description</i>",
        iconKey: "home-appliances",
        seoTitle: null,
        seoDescription: "SEO <b>text</b>",
        isPublished: false,
      });
      expect(res.statusCode).toBe(200);
      expect(
        res.json<{ data: Cat & { description: string; seoDescription: string } }>().data,
      ).toMatchObject({
        name: "Consumer Electronics",
        description: "New description",
        seoDescription: "SEO text",
        isPublished: false,
      });
      const audit = await t.prisma.auditLog.findFirstOrThrow({
        where: { action: "category.update" },
      });
      expect(audit.diff).toMatchObject({
        name: { from: "Electronics", to: "Consumer Electronics" },
        isPublished: { from: true, to: false },
      });
      const pub = (await t.app.inject({ method: "GET", url: "/api/v1/categories" })).json<{
        data: Cat[];
      }>().data;
      expect(pub.map((c) => c.slug)).not.toContain("electronics");
    });

    it("rejects empty or unknown updates and 404s on a missing id", async () => {
      const cat = await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } });
      expect((await run(owner)("PATCH", `/categories/${cat.id}`, {})).statusCode).toBe(400);
      expect(
        (await run(owner)("PATCH", `/categories/${cat.id}`, { iconKey: "nope" })).statusCode,
      ).toBe(400);
      expect(
        (await run(owner)("PATCH", `/categories/${cat.id}`, { name: "<b></b>" })).statusCode,
      ).toBe(400);
      expect((await run(owner)("PATCH", "/categories/missing", { name: "Okay" })).statusCode).toBe(
        404,
      );
    });

    it("deletes only categories without items and removes their gallery", async () => {
      const cat = await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } });
      await t.prisma.productItem.create({
        data: { categoryId: cat.id, name: "Phone", slug: "phone", description: "d" },
      });
      const blocked = await run(owner)("DELETE", `/categories/${cat.id}`);
      expect(blocked.statusCode).toBe(409);

      const empty = await t.prisma.category.findUniqueOrThrow({
        where: { slug: "fashion-lifestyle" },
      });
      const stored = await t.storage.put(Buffer.from("x"), {
        contentType: "image/webp",
        extension: "webp",
      });
      const media = await t.prisma.mediaAsset.create({
        data: {
          url: stored.url,
          publicId: stored.key,
          alt: "a",
          width: 1,
          height: 1,
          mimeType: "image/webp",
          bytes: 1,
        },
      });
      await t.prisma.categoryMedia.create({ data: { categoryId: empty.id, mediaId: media.id } });
      const res = await run(owner)("DELETE", `/categories/${empty.id}`);
      expect(res.statusCode).toBe(200);
      expect(await t.prisma.category.count({ where: { id: empty.id } })).toBe(0);
      expect(await t.prisma.mediaAsset.count()).toBe(0);
      expect(t.storage.objects.has(stored.key)).toBe(false);
      expect((await run(owner)("DELETE", `/categories/${empty.id}`)).statusCode).toBe(404);
    });

    it("reorders categories and rejects incomplete or duplicate id lists", async () => {
      const all = await t.prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
      const ids = all.map((c) => c.id).reverse();
      const res = await run(editor)("PUT", "/categories/order", { ids });
      expect(res.statusCode).toBe(200);
      const after = await t.prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
      expect(after.map((c) => c.id)).toEqual(ids);
      const pub = (await t.app.inject({ method: "GET", url: "/api/v1/categories" })).json<{
        data: Cat[];
      }>().data;
      expect(pub[0]?.slug).toBe("fashion-lifestyle");

      expect(
        (await run(editor)("PUT", "/categories/order", { ids: ids.slice(1) })).statusCode,
      ).toBe(400);
      expect(
        (await run(editor)("PUT", "/categories/order", { ids: [...ids.slice(1), ids[1] ?? ""] }))
          .statusCode,
      ).toBe(400);
      expect((await run(editor)("PUT", "/categories/order", { ids: [] })).statusCode).toBe(400);
    });

    it("reorders a category gallery; the first image becomes the cover", async () => {
      const cat = await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } });
      const a = await addMedia(t, { categoryId: cat.id, sortOrder: 1 });
      const b = await addMedia(t, { categoryId: cat.id, sortOrder: 2 });
      const res = await run(editor)("PUT", `/categories/${cat.id}/media/order`, {
        ids: [b.id, a.id],
      });
      expect(res.statusCode).toBe(200);
      const pub = (
        await t.app.inject({ method: "GET", url: "/api/v1/categories/electronics" })
      ).json<{ data: Cat }>().data;
      expect(pub.coverImage?.id).toBe(b.id);
      expect(
        (await run(editor)("PUT", `/categories/${cat.id}/media/order`, { ids: [a.id] })).statusCode,
      ).toBe(400);
      expect(
        (await run(editor)("PUT", "/categories/missing/media/order", { ids: [a.id] })).statusCode,
      ).toBe(404);
    });
  });
});
