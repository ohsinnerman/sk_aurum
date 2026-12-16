import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FALLBACK_PATH, buildFallback, serializeFallback } from "../../scripts/fallback-export.js";
import { createTestApp, seedTestData, type TestApp } from "../../src/test-utils/app.js";

const committed = readFileSync(FALLBACK_PATH, "utf8");
const committedDoc = JSON.parse(committed) as ReturnType<typeof buildFallback>;

describe("frontend fallback.json", () => {
  it("deep-equals a fresh export from the seed data (run `pnpm --filter backend fallback:export` on drift)", () => {
    expect(JSON.parse(committed)).toEqual(buildFallback());
  });

  it("is formatted exactly as the exporter writes it (2-space JSON, trailing newline)", () => {
    expect(committed).toBe(serializeFallback(buildFallback()));
    expect(committed.endsWith("}\n")).toBe(true);
  });

  it("has the contract shape", () => {
    const doc = buildFallback();
    expect(Object.keys(doc)).toEqual(["content", "categories", "openings"]);
    expect(Object.keys(doc.content)).toEqual(["blocks", "settings", "publishedAt"]);
    expect(doc.content.publishedAt).toBeNull();
    expect(doc.categories.map((c) => c.id)).toEqual(doc.categories.map((c) => `cat-${c.slug}`));
    expect(doc.categories).toHaveLength(6);
    expect(doc.openings).toEqual([]);
  });
});

describe("fallback.json versus the live API (seeded database)", () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await createTestApp();
    await seedTestData(t.prisma);
  });
  afterEach(async () => {
    await t.close();
  });

  it("GET /content equals fallback.content, so the site looks identical with or without the API", async () => {
    const res = await t.app.inject({ method: "GET", url: "/api/v1/content" });
    const { data } = res.json<{ data: unknown }>();
    expect(data).toEqual(committedDoc.content);
  });

  it("GET /categories/:slug equals the fallback category (ids aside)", async () => {
    const fallback = committedDoc.categories;
    const list = (await t.app.inject({ method: "GET", url: "/api/v1/categories" })).json<{
      data: Array<{ slug: string }>;
    }>().data;
    expect(list.map((c) => c.slug)).toEqual(fallback.map((c) => c.slug));
    for (const expected of fallback) {
      const res = await t.app.inject({ method: "GET", url: `/api/v1/categories/${expected.slug}` });
      const actual = res.json<{ data: Record<string, unknown> }>().data;
      expect({ ...actual, id: undefined }).toEqual({ ...expected, id: undefined });
    }
  });

  it("GET /careers/openings equals fallback.openings", async () => {
    const res = await t.app.inject({ method: "GET", url: "/api/v1/careers/openings" });
    expect(res.json<{ data: unknown }>().data).toEqual(committedDoc.openings);
  });
});
