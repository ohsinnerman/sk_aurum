import { expect, test, type Page } from "@playwright/test";
import { PRELOADER_SEEN_KEY, PUBLIC_ROUTES } from "../e2e/routes";

/**
 * Live acceptance checks that only make sense against a deployed site: real API data, every link on every page,
 * browser errors, images and the admin gate. Read-only; run with playwright.uat.config.ts.
 */
const API = (process.env.UAT_API_URL ?? "").replace(/\/$/, "");

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "1"), PRELOADER_SEEN_KEY);
  // Safety net: this suite never writes. Abort any non-GET call to the API except the one failed login below.
  await page.route(`${API}/**`, (route) => {
    const r = route.request();
    const allowed =
      ["GET", "HEAD", "OPTIONS"].includes(r.method()) || r.url().endsWith("/admin/auth/login");
    return allowed ? route.continue() : route.abort();
  });
});

/** Visits a page and records browser errors, failed requests and broken images. */
async function visit(page: Page, path: string) {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  const res = await page.goto(path, { waitUntil: "networkidle" });
  expect(res?.status(), path).toBe(200);
  // Lazy images: scroll through the page so every image is requested.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  await page.waitForLoadState("networkidle");
  const broken = await page.$$eval("img", (imgs) =>
    imgs
      .filter((i) => i.complete && i.naturalWidth === 0 && i.loading !== "lazy")
      .map((i) => i.currentSrc || i.src),
  );
  return { errors, broken };
}

for (const route of PUBLIC_ROUTES) {
  test(`${route}: loads with no browser errors, failed requests or broken images`, async ({
    page,
  }) => {
    const { errors, broken } = await visit(page, route);
    expect(errors, `${route} errors`).toEqual([]);
    expect(broken, `${route} broken images`).toEqual([]);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("#site-footer")).toBeVisible();
  });
}

test("every link on every public page resolves", async ({ page, request }) => {
  test.setTimeout(240_000);
  const internal = new Set<string>();
  const external = new Set<string>();
  const origin = new URL(test.info().project.use.baseURL!).origin;
  for (const route of PUBLIC_ROUTES) {
    await page.goto(route);
    for (const href of await page.$$eval("a[href]", (as) =>
      as.map((a) => (a as HTMLAnchorElement).href),
    )) {
      const url = new URL(href);
      if (url.origin === origin) internal.add(url.pathname + url.search);
      else external.add(url.protocol);
    }
  }
  const broken: string[] = [];
  for (const path of internal) {
    const res = await request.get(path, { maxRedirects: 3 });
    if (res.status() >= 400) broken.push(`${res.status()} ${path}`);
  }
  expect(broken).toEqual([]);
  // Only expected kinds of outbound link (phone, e-mail, WhatsApp/social over HTTPS): nothing over plain HTTP.
  expect([...external].filter((p) => !["tel:", "mailto:", "https:"].includes(p))).toEqual([]);
});

test("category pages show the live data from the API", async ({ page, request }) => {
  const res = await request.get(`${API}/api/v1/categories`);
  expect(res.ok()).toBe(true);
  const { data } = (await res.json()) as { data: { slug: string; name: string }[] };
  expect(data.length).toBeGreaterThan(0);
  for (const c of data) {
    await page.goto(`/products/${c.slug}`);
    await expect(page.locator("h1"), c.slug).toContainText(c.name);
  }
});

test("the founder's contact details are correct everywhere they appear", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.locator('a[href="tel:+919380658749"]').first()).toBeVisible();
  await expect(
    page.locator('a[href^="mailto:sumanthsumanth29060@gmail.com"]').first(),
  ).toBeVisible();
  await expect(page.locator('a[href^="https://wa.me/919380658749"]').first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/Private Limited/);
});

test("the footer offers the admin sign-in", async ({ page }) => {
  await page.goto("/");
  const link = page.locator("#site-footer").getByRole("link", { name: "Admin sign-in" });
  await expect(link).toHaveAttribute("href", "/admin/login");
});

test("admin is gated: pages redirect to sign-in and a wrong login is refused politely", async ({
  page,
  context,
}) => {
  for (const path of ["/admin", "/admin/enquiries", "/admin/users"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/admin\/login$/);
  }
  await page.getByLabel("Email address").fill(`uat-${Date.now()}@example.invalid`);
  await page.getByLabel("Password").fill("Not-the-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login$/);
  const cookies = await context.cookies();
  expect(cookies.filter((c) => c.name.startsWith("ska_"))).toEqual([]);
});
