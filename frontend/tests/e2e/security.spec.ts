import { expect, test } from "@playwright/test";
import { PRELOADER_SEEN_KEY } from "./routes";

test.skip(!!process.env.ADMIN_E2E, "Public suite only");

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    window.sessionStorage.setItem(key, "1");
  }, PRELOADER_SEEN_KEY);
});

const PAGES = ["/", "/products/electronics", "/contact", "/admin/login"];

for (const path of PAGES) {
  test(`${path} sends a CSP and the browser reports no CSP violations`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => {
      if (/content security policy|refused to (load|apply|execute|connect)/i.test(m.text())) {
        problems.push(m.text());
      }
    });
    page.on("pageerror", (e) => problems.push(e.message));
    // Violations also surface as DOM events; collect them in case the console text differs between engines.
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) => {
        console.error(`Content Security Policy violation: ${e.violatedDirective} ${e.blockedURI}`);
      });
    });

    const res = await page.goto(path);
    const csp = res?.headers()["content-security-policy"] ?? "";
    expect(csp, `${path} CSP header`).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).toContain("object-src 'none'");
    await page.waitForLoadState("networkidle");
    // Exercise a little interaction so lazy chunks, fonts and inline styles load under the policy.
    await page.mouse.wheel(0, 1200);
    await page.waitForTimeout(500);
    expect(problems).toEqual([]);
  });
}

test("the admin CSP is its own policy (same-origin connections) and the public one allows Cloudinary images", async ({
  request,
}) => {
  const admin = (await request.get("/admin/login")).headers()["content-security-policy"] ?? "";
  const home = (await request.get("/")).headers()["content-security-policy"] ?? "";
  expect(admin).toContain("connect-src 'self'");
  expect(admin).toContain("img-src 'self' data: blob:");
  expect(home).toContain("https://res.cloudinary.com");
  expect(home).toContain("frame-ancestors 'none'");
});
