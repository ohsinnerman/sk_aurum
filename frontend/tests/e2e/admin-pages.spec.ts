import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { sql } from "./db";

/**
 * Acceptance walk through every admin page, as the Owner and as an Editor the Owner creates in the UI, on desktop and
 * on a phone. Every page must open with its heading and no browser errors; owner-only pages must refuse the Editor.
 * Run with `playwright test -c playwright.admin.config.ts`.
 */
test.skip(!process.env.ADMIN_E2E, "Needs the real API: use playwright.admin.config.ts");
test.describe.configure({ mode: "serial" });

const root = resolve(__dirname, "../../..");
const unique = randomBytes(4).toString("hex");
const OWNER = {
  email: `uat-owner-${unique}@example.com`,
  password: `Uat-${randomBytes(6).toString("hex")}-Aa1!`,
};
const EDITOR = {
  email: `uat-editor-${unique}@example.com`,
  password: `Uat-${randomBytes(6).toString("hex")}-Bb2!`,
};

const PAGES = [
  { path: "/admin", heading: "Dashboard" },
  { path: "/admin/content", heading: "Content" },
  { path: "/admin/categories", heading: "Categories" },
  { path: "/admin/items", heading: "Items" },
  { path: "/admin/media", heading: "Media" },
  { path: "/admin/enquiries", heading: "Enquiries" },
  { path: "/admin/careers", heading: "Careers" },
  { path: "/admin/settings", heading: "Settings", ownerOnly: true },
  { path: "/admin/users", heading: "Users", ownerOnly: true },
  { path: "/admin/audit", heading: "Audit", ownerOnly: true },
];

test.beforeAll(() => {
  execFileSync("pnpm", ["--filter", "backend", "admin:create"], {
    cwd: root,
    env: { ...process.env, ADMIN_EMAIL: OWNER.email, ADMIN_PASSWORD: OWNER.password },
    stdio: "pipe",
  });
});

test.afterAll(() => {
  sql(`DELETE FROM "AdminUser" WHERE email IN ('${OWNER.email}', '${EDITOR.email}')`);
});

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`exception: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });
  page.on("response", (r) => {
    if (r.status() >= 500) errors.push(`${r.status()} ${r.url()}`);
  });
  return errors;
}

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto("/admin/login");
  await page.getByLabel("Email address").fill(who.email);
  await page.getByLabel("Password").fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  // The password never travels in the address bar.
  expect(page.url()).not.toContain("password");
}

for (const device of ["desktop", "phone"] as const) {
  test.describe(device, () => {
    test.use(
      device === "phone"
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : {},
    );

    test("the owner opens every admin page without errors", async ({ page }) => {
      const errors = watchErrors(page);
      await signIn(page, OWNER);
      for (const p of PAGES) {
        await page.goto(p.path);
        await expect(
          page.getByRole("heading", { level: 1, name: p.heading }),
          p.path,
        ).toBeVisible();
        await expect(page.getByText("Only the site owner can open this page.")).toHaveCount(0);
      }
      expect(errors).toEqual([]);
    });
  });
}

test("the owner adds an editor, who sees the shared pages but is refused the owner-only ones", async ({
  browser,
}) => {
  const owner = await browser.newPage();
  await signIn(owner, OWNER);
  await owner.goto("/admin/users");
  await owner.getByRole("button", { name: "New editor" }).click();
  const dialog = owner.getByRole("dialog");
  await dialog.getByLabel("Email address").fill(EDITOR.email);
  await dialog.getByLabel("Password").fill(EDITOR.password);
  await dialog.getByRole("button", { name: "Create editor" }).click();
  await expect(owner.getByRole("row", { name: new RegExp(EDITOR.email) })).toBeVisible();
  await owner.close();

  const page = await browser.newPage();
  const errors = watchErrors(page);
  await signIn(page, EDITOR);
  const nav = page.getByRole("navigation", { name: "Admin" }).first();
  for (const label of ["Settings", "Users", "Audit"]) {
    await expect(nav.getByRole("link", { name: label, exact: true })).toHaveCount(0);
  }
  for (const p of PAGES) {
    await page.goto(p.path);
    await expect(page.getByRole("heading", { level: 1, name: p.heading }), p.path).toBeVisible();
    await expect(page.getByText("Only the site owner can open this page."), p.path).toHaveCount(
      p.ownerOnly ? 1 : 0,
    );
  }
  // The API refuses too, whatever the UI shows: an Editor cannot list users.
  const status = await page.evaluate(
    async () => (await fetch("/api/v1/admin/users", { credentials: "include" })).status,
  );
  expect(status).toBe(403);
  expect(errors.filter((e) => !e.includes("403"))).toEqual([]);
  await page.close();
});
