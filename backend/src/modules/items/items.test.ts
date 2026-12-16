import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp, errBody, seedTestData, type TestApp } from "../../test-utils/app.js";
import { adminRequest, signIn, type Session } from "../../test-utils/auth.js";

interface Item {
  id: string;
  slug: string;
  name: string;
  isPublished: boolean;
  sortOrder: number;
  categoryId: string;
  media: Array<{ id: string }>;
}

describe("items (admin)", () => {
  let t: TestApp;
  let editor: Session;
  let run: ReturnType<typeof adminRequest>;
  let categoryId: string;
  beforeEach(async () => {
    t = await createTestApp();
    await seedTestData(t.prisma);
    editor = await signIn(t, { role: "EDITOR", email: "ed@example.com" });
    run = adminRequest(t, editor);
    categoryId = (await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } })).id;
  });
  afterEach(async () => {
    await t.close();
  });

  const create = async (name: string, extra: Record<string, unknown> = {}) => {
    const res = await run("POST", "/items", {
      categoryId,
      name,
      description: `About ${name}`,
      ...extra,
    });
    expect(res.statusCode).toBe(201);
    return res.json<{ data: Item }>().data;
  };

  it("requires authentication", async () => {
    expect((await t.app.inject({ method: "GET", url: "/api/v1/admin/items" })).statusCode).toBe(
      401,
    );
  });

  it("creates draft items appended in order and never exposes price or sku", async () => {
    const a = await create("Smart Phone");
    const b = await create("Laptop", { isPublished: true });
    expect(a).toMatchObject({ slug: "smart-phone", isPublished: false, sortOrder: 1 });
    expect(b).toMatchObject({ slug: "laptop", isPublished: true, sortOrder: 2 });
    expect(a).not.toHaveProperty("priceInPaise");
    expect(a).not.toHaveProperty("sku");
    const ignored = await run("POST", "/items", {
      categoryId,
      name: "Priced",
      description: "d",
      priceInPaise: 100,
      sku: "X",
    });
    expect(ignored.statusCode).toBe(201);
    const row = await t.prisma.productItem.findFirstOrThrow({ where: { name: "Priced" } });
    expect(row.priceInPaise).toBeNull();
    expect(row.sku).toBeNull();
  });

  it("validates input, unknown categories and duplicate slugs", async () => {
    expect(
      (await run("POST", "/items", { categoryId, name: "x", description: "d" })).statusCode,
    ).toBe(400);
    const ghost = await run("POST", "/items", {
      categoryId: "ghost",
      name: "Valid name",
      description: "d",
    });
    expect(ghost.statusCode).toBe(400);
    expect(errBody(ghost).error.details).toEqual([
      { field: "categoryId", message: "Category does not exist" },
    ]);
    await create("Same Name");
    expect(
      (await run("POST", "/items", { categoryId, name: "Same Name", description: "d" })).statusCode,
    ).toBe(409);
    expect(
      (await run("POST", "/items", { categoryId, name: "<b></b>", description: "d" })).statusCode,
    ).toBe(400);
  });

  it("lists with pagination and filters", async () => {
    for (const n of ["One", "Two", "Three"])
      await create(`Item ${n}`, { isPublished: n !== "Two" });
    const page1 = await run("GET", "/items?pageSize=2&page=1");
    expect(page1.json<{ data: Item[]; meta: unknown }>().data).toHaveLength(2);
    expect(page1.json<{ meta: unknown }>().meta).toEqual({ page: 1, pageSize: 2, total: 3 });
    const page2 = await run("GET", "/items?pageSize=2&page=2");
    expect(page2.json<{ data: Item[] }>().data).toHaveLength(1);
    const unpublished = await run("GET", "/items?published=false");
    expect(unpublished.json<{ data: Item[] }>().data.map((i) => i.name)).toEqual(["Item Two"]);
    const byCat = await run("GET", `/items?categoryId=${categoryId}`);
    expect(byCat.json<{ meta: { total: number } }>().meta.total).toBe(3);
    expect((await run("GET", "/items?pageSize=1000")).statusCode).toBe(400);
  });

  it("gets, updates, publishes and unpublishes, clearing the public cache", async () => {
    const item = await create("Tablet");
    expect((await run("GET", `/items/${item.id}`)).statusCode).toBe(200);
    expect((await run("GET", "/items/missing")).statusCode).toBe(404);

    const before = await t.app.inject({ method: "GET", url: "/api/v1/categories/electronics" });
    expect(before.json<{ data: { items: unknown[] } }>().data.items).toHaveLength(0);

    const pub = await run("POST", `/items/${item.id}/publish`);
    expect(pub.json<{ data: Item }>().data.isPublished).toBe(true);
    const live = await t.app.inject({ method: "GET", url: "/api/v1/categories/electronics" });
    expect(
      live.json<{ data: { items: Array<{ slug: string }> } }>().data.items.map((i) => i.slug),
    ).toEqual(["tablet"]);

    const upd = await run("PATCH", `/items/${item.id}`, {
      name: "Tablet <b>Pro</b>",
      description: "Line one\n\nLine two",
      slug: "tablet-pro",
    });
    expect(upd.json<{ data: Item & { description: string } }>().data).toMatchObject({
      name: "Tablet Pro",
      slug: "tablet-pro",
      description: "Line one\n\nLine two",
    });
    const audit = await t.prisma.auditLog.findFirstOrThrow({ where: { action: "item.update" } });
    expect(audit.diff).toMatchObject({ name: { from: "Tablet", to: "Tablet Pro" } });

    const unp = await run("POST", `/items/${item.id}/unpublish`);
    expect(unp.json<{ data: Item }>().data.isPublished).toBe(false);
    expect((await run("POST", "/items/missing/publish")).statusCode).toBe(404);
    expect((await run("PATCH", `/items/${item.id}`, {})).statusCode).toBe(400);
    expect((await run("PATCH", `/items/${item.id}`, { name: "<b></b>" })).statusCode).toBe(400);
    expect((await run("PATCH", "/items/missing", { name: "Okay name" })).statusCode).toBe(404);
  });

  it("409s when an update would duplicate a slug in the category", async () => {
    const a = await create("Alpha");
    await create("Beta");
    expect((await run("PATCH", `/items/${a.id}`, { slug: "beta" })).statusCode).toBe(409);
  });

  it("reorders within a category and validates the id list", async () => {
    const a = await create("A item", { isPublished: true });
    const b = await create("B item", { isPublished: true });
    const c = await create("C item", { isPublished: true });
    const res = await run("PUT", "/items/order", { categoryId, ids: [c.id, a.id, b.id] });
    expect(res.statusCode).toBe(200);
    const pub = await t.app.inject({ method: "GET", url: "/api/v1/categories/electronics" });
    expect(
      pub.json<{ data: { items: Array<{ slug: string }> } }>().data.items.map((i) => i.slug),
    ).toEqual(["c-item", "a-item", "b-item"]);
    expect((await run("PUT", "/items/order", { categoryId, ids: [a.id] })).statusCode).toBe(400);
    expect(
      (await run("PUT", "/items/order", { categoryId: "ghost", ids: [a.id] })).statusCode,
    ).toBe(404);
  });

  it("deletes an item together with its photographs", async () => {
    const item = await create("Doomed");
    const stored = await t.storage.put(Buffer.from("x"), {
      contentType: "image/webp",
      extension: "webp",
    });
    const m = await t.prisma.mediaAsset.create({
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
    await t.prisma.itemMedia.create({ data: { itemId: item.id, mediaId: m.id } });
    expect((await run("DELETE", `/items/${item.id}`)).statusCode).toBe(200);
    expect(await t.prisma.mediaAsset.count()).toBe(0);
    expect(t.storage.objects.size).toBe(0);
    expect((await run("DELETE", `/items/${item.id}`)).statusCode).toBe(404);
  });

  it("reorders an item gallery", async () => {
    const item = await create("Gallery");
    const mk = async (n: number) => {
      const m = await t.prisma.mediaAsset.create({
        data: {
          url: `http://x/${n}`,
          publicId: `${n}.webp`,
          alt: "a",
          width: 1,
          height: 1,
          mimeType: "image/webp",
          bytes: 1,
        },
      });
      await t.prisma.itemMedia.create({ data: { itemId: item.id, mediaId: m.id, sortOrder: n } });
      return m.id;
    };
    const [m1, m2] = [await mk(1), await mk(2)];
    expect((await run("PUT", `/items/${item.id}/media/order`, { ids: [m2, m1] })).statusCode).toBe(
      200,
    );
    const got = (await run("GET", `/items/${item.id}`)).json<{ data: Item }>().data;
    expect(got.media.map((m) => m.id)).toEqual([m2, m1]);
    expect((await run("PUT", `/items/${item.id}/media/order`, { ids: [m1] })).statusCode).toBe(400);
    expect((await run("PUT", "/items/missing/media/order", { ids: [m1] })).statusCode).toBe(404);
  });
});
