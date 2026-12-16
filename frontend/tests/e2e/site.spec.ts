import { expect, test, type Page } from "@playwright/test";

const SEEN_KEY = "skaurum:preloader-seen";

/** Skip the preloader (as a returning visitor in the same session) unless a test is about it. */
test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    window.sessionStorage.setItem(key, "1");
  }, SEEN_KEY);
});

const ROUTES = [
  "/",
  "/about",
  "/products",
  "/products/electronics",
  "/products/home-appliances",
  "/products/beauty-personal-care",
  "/products/groceries-daily-essentials",
  "/products/kitchen-household",
  "/products/fashion-lifestyle",
  "/vision-mission",
  "/founder",
  "/careers",
  "/contact",
  "/privacy-policy",
];

test("every route returns 200 with a unique title and exactly one h1", async ({ page }) => {
  const titles = new Map<string, string>();
  for (const route of ROUTES) {
    const res = await page.goto(route);
    expect(res?.status(), route).toBe(200);
    await expect(page.locator("h1"), route).toHaveCount(1);
    const title = await page.title();
    expect(title.length, route).toBeGreaterThan(5);
    expect(titles.has(title), `${route} duplicates the title of ${titles.get(title)}`).toBe(false);
    titles.set(title, route);
    await expect(page.locator('link[rel="canonical"]'), route).toHaveCount(1);
  }
});

test("unknown pages return the 404 page", async ({ page }) => {
  const res = await page.goto("/products/not-a-category");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/could not be found/i);
  await expect(page.getByRole("link", { name: /browse our products/i })).toBeVisible();
  const res2 = await page.goto("/definitely-missing");
  expect(res2?.status()).toBe(404);
});

test("the menu opens, lists every page and navigates", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /menu/i }).first().click();
  const menu = page.getByRole("dialog", { name: "Site menu" });
  await expect(menu).toBeVisible();
  const nav = menu.getByRole("navigation", { name: "Site" });
  await expect(nav.getByRole("link")).toHaveCount(8);
  await nav.getByRole("link", { name: /Vision & Mission/ }).click();
  await expect(page).toHaveURL(/\/vision-mission$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Vision");
});

test("every internal link in the menu resolves", async ({ page, request }) => {
  await page.goto("/");
  const hrefs = await page
    .locator('a[href^="/"]')
    .evaluateAll((els) =>
      Array.from(new Set(els.map((e) => (e as HTMLAnchorElement).getAttribute("href") ?? ""))),
    );
  for (const href of hrefs) {
    const path = href.split("#")[0] ?? "";
    if (!path) continue;
    const res = await request.get(path);
    expect(res.status(), href).toBe(200);
  }
});

test("products filter toggles, updates the URL and works from ?category=", async ({ page }) => {
  await page.goto("/products");
  await expect(page.locator("main h2")).toHaveCount(6);
  const chip = page.getByRole("button", { name: "Electronics" });
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\?category=electronics$/);
  await expect(page.locator("main h2")).toHaveCount(1);
  await chip.click();
  await expect(page.locator("main h2")).toHaveCount(6);
  await page.goto("/products?category=fashion-lifestyle");
  await expect(page.getByRole("button", { name: "Fashion & Lifestyle" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("main h2")).toHaveCount(1);
});

test("category gallery lightbox opens, navigates and closes with focus returned", async ({
  page,
}) => {
  await page.goto("/products/electronics");
  await expect(page.getByText("Product photographs coming soon.")).toBeVisible();
  const thumb = page.getByRole("button", { name: /Open image 1 of 6/ });
  await thumb.scrollIntoViewIfNeeded();
  await thumb.click();
  const dialog = page.getByRole("dialog", { name: /Electronics gallery/ });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("1 / 6");
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toContainText("2 / 6");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(thumb).toBeFocused();
});

test("category page enquiry links are prefilled", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/products/electronics");
  const wa = page.getByRole("link", { name: /enquire on whatsapp/i });
  const href = (await wa.getAttribute("href")) ?? "";
  expect(href.startsWith("https://wa.me/919380658749?text=")).toBe(true);
  expect(decodeURIComponent(href)).toContain(
    "Hello SK AURUM, I would like to know more about Electronics.",
  );
  await expect(page.getByRole("link", { name: /send an enquiry/i }).first()).toHaveAttribute(
    "href",
    "/contact?category=electronics",
  );
});

async function mockEnquiry(page: Page, status: number, body: unknown) {
  const calls: unknown[] = [];
  await page.route("**/api/v1/enquiries", async (route) => {
    const cors = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-expose-headers": "Retry-After",
    };
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: cors });
      return;
    }
    calls.push(route.request().postDataJSON());
    await route.fulfill({
      status,
      contentType: "application/json",
      headers: status === 429 ? { ...cors, "Retry-After": "20" } : cors,
      body: JSON.stringify(body),
    });
  });
  return calls;
}

test("contact form validates, then submits with honeypot empty and a numeric startedAt", async ({
  page,
}) => {
  // The client needs an API base: run these against a build with NEXT_PUBLIC_API_URL set (the request itself is mocked).
  const calls = await mockEnquiry(page, 201, { data: { id: "enq_1" } });
  await page.goto("/contact?category=electronics");
  await expect(page.getByLabel(/^Category/)).toHaveValue("electronics");
  await page.getByRole("button", { name: /send enquiry/i }).click();
  await expect(page.locator("#enquiry-status")).toContainText(/please fix/i);
  await page.getByLabel(/^Name/).fill("Asha Rao");
  await page.locator('input[type="email"]').fill("asha@example.com");
  await page.getByLabel(/^Message/).fill("I would like a catalogue please.");
  await page.getByRole("button", { name: /send enquiry/i }).click();
  await expect(page.getByText(/your enquiry is on its way/i)).toBeVisible();
  expect(calls).toHaveLength(1);
  const body = calls[0] as Record<string, unknown>;
  expect(body.website).toBe("");
  expect(typeof body.startedAt).toBe("number");
  expect(body.categorySlug).toBe("electronics");
});

test("contact form shows a rate-limited error and keeps the entries", async ({ page }) => {
  await mockEnquiry(page, 429, {
    error: { code: "RATE_LIMITED", message: "Slow down", requestId: "r1" },
  });
  await page.goto("/contact");
  await page.getByLabel(/^Name/).fill("Asha Rao");
  await page.locator('input[type="email"]').fill("asha@example.com");
  await page.getByLabel(/^Message/).fill("I would like a catalogue please.");
  await page.getByRole("button", { name: /send enquiry/i }).click();
  await expect(page.locator("#enquiry-status")).toContainText(/too many attempts/i);
  await expect(page.getByLabel(/^Name/)).toHaveValue("Asha Rao");
});

test("contact links: tel, mailto and WhatsApp", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.locator('[data-tile="call"]')).toHaveAttribute("href", "tel:+919380658749");
  await expect(page.locator('[data-tile="email"]')).toHaveAttribute("href", /^mailto:.+@.+/);
  await expect(page.locator('[data-tile="whatsapp"]')).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/919380658749\?text=/,
  );
  await expect(page.locator('[data-tile="form"]')).toHaveAttribute("href", "#enquiry-form");
  await expect(page.locator("#enquiry-form")).toBeVisible();
  await expect(page.getByText("+91 9380658749").first()).toBeVisible();
});

test("home closing call-to-action links to the phone", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Contact us: \+91 9380658749/ })).toHaveAttribute(
    "href",
    "tel:+919380658749",
  );
});

test("privacy policy has a table of contents and the draft notice", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/privacy-policy");
  await expect(page.getByRole("note")).toContainText(/Draft only/);
  const toc = page.getByRole("navigation", { name: /table of contents/i });
  await expect(toc.getByRole("link").first()).toBeVisible();
  await toc.getByRole("link", { name: /Your rights/ }).click();
  await expect(page).toHaveURL(/#your-rights$/);
});

for (const width of [360, 768, 1280]) {
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const route of [...ROUTES, "/admin/login"]) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${route} at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
}
