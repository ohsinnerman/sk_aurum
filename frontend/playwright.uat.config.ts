import { defineConfig, devices } from "@playwright/test";

/**
 * User acceptance run against a DEPLOYED site (production or staging). Read-only: it reuses the public end-to-end
 * suites (their form submissions are intercepted in the browser, never sent) and adds tests/uat/live.uat.ts.
 *
 *   UAT_BASE_URL=https://<site> UAT_API_URL=https://<api> pnpm --filter frontend exec playwright test -c playwright.uat.config.ts
 */
const baseURL = process.env.UAT_BASE_URL?.replace(/\/$/, "");
if (!baseURL)
  throw new Error(
    "Set UAT_BASE_URL to the deployed site origin, e.g. https://sk-aurum-web.<subdomain>.workers.dev",
  );
if (!process.env.UAT_API_URL) throw new Error("Set UAT_API_URL to the deployed API origin");

export default defineConfig({
  testDir: "./tests",
  testMatch: [
    "e2e/site.spec.ts",
    "e2e/seo.spec.ts",
    "e2e/a11y.spec.ts",
    "e2e/security.spec.ts",
    "e2e/preloader.spec.ts",
    "uat/*.uat.ts",
  ],
  fullyParallel: true,
  workers: 4,
  // The network between the runner and the edge is not part of what is being accepted.
  retries: 1,
  timeout: 60_000,
  reporter: [["list"], ["html", { open: "never", outputFolder: "uat-report" }]],
  use: { baseURL, trace: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
