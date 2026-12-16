import { expect, test } from "@playwright/test";
import { PRELOADER_SEEN_KEY, PUBLIC_ROUTES } from "./routes";

test.skip(!!process.env.ADMIN_E2E, "Public suite only");

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    window.sessionStorage.setItem(key, "1");
  }, PRELOADER_SEEN_KEY);
});

test("every public route has a unique title and description, a canonical link and valid JSON-LD", async ({
  page,
}) => {
  const titles = new Map<string, string>();
  const descriptions = new Map<string, string>();
  for (const route of PUBLIC_ROUTES) {
    await page.goto(route);
    const title = await page.title();
    expect(title.length, `${route} title`).toBeGreaterThan(5);
    expect(titles.get(title), `${route} duplicates the title of ${titles.get(title)}`).toBe(
      undefined,
    );
    titles.set(title, route);
    expect(
      title.split("SK AURUM").length - 1,
      `${route} repeats the brand in "${title}"`,
    ).toBeLessThanOrEqual(1);

    const description =
      (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
    expect(description.length, `${route} description`).toBeGreaterThan(30);
    expect(
      descriptions.get(description),
      `${route} duplicates the description of ${descriptions.get(description)}`,
    ).toBe(undefined);
    descriptions.set(description, route);

    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical, `${route} canonical`).toHaveCount(1);
    expect(await canonical.getAttribute("href"), route).toMatch(/^https?:\/\/.+/);

    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((els) => els.map((e) => e.textContent ?? ""));
    expect(blocks.length, `${route} JSON-LD blocks`).toBeGreaterThan(0);
    const parsed = blocks.map((b) => JSON.parse(b) as Record<string, unknown>);
    for (const data of parsed) {
      expect(data["@context"], route).toBe("https://schema.org");
      expect(typeof data["@type"], route).toBe("string");
    }
    const org = parsed.find((d) => d["@type"] === "Organization");
    expect(org, `${route} Organization`).toBeDefined();
    for (const key of ["name", "founder", "telephone", "email", "url"]) {
      expect(org?.[key], `${route} Organization.${key}`).toBeTruthy();
    }
    expect(org).not.toHaveProperty("address");
    expect(org).not.toHaveProperty("logo");
  }
});

test("sitemap.xml lists every public route including the six category pages", async ({
  request,
}) => {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => new URL(m[1]!).pathname);
  for (const route of PUBLIC_ROUTES) expect(locs, route).toContain(route);
  expect(locs.filter((p) => p.startsWith("/products/"))).toHaveLength(6);
  expect(locs.some((p) => p.startsWith("/admin"))).toBe(false);
});

test("robots.txt disallows /admin and /api and points at the sitemap", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  const txt = await res.text();
  expect(txt).toMatch(/Disallow:\s*\/admin/);
  expect(txt).toMatch(/Disallow:\s*\/api/);
  expect(txt).toMatch(/Sitemap:\s*https?:\/\/.+\/sitemap\.xml/);
});

test("admin pages are noindex", async ({ page, request }) => {
  await page.goto("/admin/login");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  // A protected admin route redirects to the login page, which is also noindex.
  const res = await request.get("/admin/content", { maxRedirects: 0 });
  const header = res.headers()["x-robots-tag"] ?? "";
  const body = res.status() === 200 ? await res.text() : "";
  expect(header + body).toMatch(/noindex/);
});
