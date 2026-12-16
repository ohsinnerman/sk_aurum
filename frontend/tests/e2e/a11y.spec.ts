import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { PRELOADER_SEEN_KEY, PUBLIC_ROUTES } from "./routes";

test.skip(!!process.env.ADMIN_E2E, "Public suite only");

test.use({ reducedMotion: "reduce" });

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    window.sessionStorage.setItem(key, "1");
  }, PRELOADER_SEEN_KEY);
});

for (const route of [...PUBLIC_ROUTES, "/admin/login"]) {
  test(`axe: no serious or critical violations on ${route}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    // Entrance fades (opacity-only under reduced motion) must finish first: axe measures contrast with the element's
    // current opacity, so text caught mid-fade reads as low contrast.
    await page.waitForFunction(
      () =>
        Array.from(document.querySelectorAll<HTMLElement>("[style*='opacity']")).every((el) => {
          const o = Number(getComputedStyle(el).opacity);
          return o === 0 || o === 1;
        }),
      null,
      { timeout: 5000 },
    );
    expect(errors, `${route} uncaught page errors`).toEqual([]);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    const blocking = results.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(
      blocking.map((v) => ({
        id: v.id,
        impact: v.impact,
        targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
      })),
      route,
    ).toEqual([]);
  });
}

test.describe("keyboard only", () => {
  test("Tab reaches the skip link, header links and the menu button; the menu opens, lists 8 links and Escape closes", async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === "webkit", "Safari does not Tab to links without a system setting");
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const label = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el) return "";
        return `${el.tagName.toLowerCase()}|${el.getAttribute("aria-label") ?? el.textContent?.trim() ?? ""}`;
      });
      seen.push(label);
      if (/menu/i.test(label) && label.startsWith("button")) break;
    }
    expect(seen[0]).toMatch(/skip to content/i);
    expect(seen.some((s) => s.startsWith("a|"))).toBe(true); // header links before the menu button
    const menuButton = page.getByRole("button", { name: /menu/i }).first();
    await expect(menuButton).toBeFocused();

    await page.keyboard.press("Enter");
    const menu = page.getByRole("dialog", { name: "Site menu" });
    await expect(menu).toBeVisible();
    const links = menu.getByRole("navigation", { name: "Site" }).getByRole("link");
    await expect(links).toHaveCount(8);
    // Every one of the 8 links takes focus by Tab.
    const reached = new Set<string>();
    for (let i = 0; i < 20 && reached.size < 8; i++) {
      await page.keyboard.press("Tab");
      const href = await page.evaluate(() => {
        const el = document.activeElement as HTMLAnchorElement | null;
        return el?.closest("nav[aria-label='Site']") ? el.getAttribute("href") : null;
      });
      if (href) reached.add(href);
    }
    expect(reached.size).toBe(8);

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(menuButton).toBeFocused();
  });

  test("the contact form is fully operable by keyboard", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "Safari does not Tab to links without a system setting");
    await page.goto("/contact");
    await page.waitForLoadState("networkidle");
    const form = page.getByRole("form", { name: "Enquiry form" });
    await form.locator("#enquiry-name").focus();

    await page.keyboard.type("Asha Rao");
    await page.keyboard.press("Tab");
    await expect(form.locator("#enquiry-email")).toBeFocused();
    await page.keyboard.type("asha@example.com");
    await page.keyboard.press("Tab");
    await expect(form.locator("#enquiry-phone")).toBeFocused();
    await page.keyboard.press("Tab");
    const category = form.locator("#enquiry-category");
    await expect(category).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(category).not.toHaveValue("");
    await page.keyboard.press("Tab");
    await expect(form.locator("#enquiry-message")).toBeFocused();
    await page.keyboard.type("I would like a catalogue please.");
    await page.keyboard.press("Tab");
    const consent = form.getByRole("checkbox");
    await expect(consent).toBeFocused();
    await page.keyboard.press("Space");
    await expect(consent).toBeChecked();
    // The honeypot must not be a tab stop: the next stop is the submit button.
    await page.keyboard.press("Tab");
    const submit = form.getByRole("button", { name: /send enquiry/i });
    await expect(submit).toBeFocused();

    // Activating the submit with the keyboard reaches the handler (invalid empty field case is covered below).
    await form.locator("#enquiry-name").fill("");
    await submit.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#enquiry-status")).toContainText(/please fix/i);
  });
});
