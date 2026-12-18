import { defineConfig, devices } from "@playwright/test";

/**
 * Admin and integration end-to-end config: runs only tests/e2e/admin.spec.ts and integration.spec.ts against a REAL backend (port 4000, backend/.env) and the
 * production frontend (port 3000) with API_URL pointing at it. The public suite (playwright.config.ts) stays API-free.
 *
 *   pnpm --filter frontend exec playwright test -c playwright.admin.config.ts
 */
const SECRET = "e2e-revalidate-secret-not-for-production-use";
process.env.ADMIN_E2E = "1";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: ["admin.spec.ts", "admin-pages.spec.ts", "integration.spec.ts"],
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3000", trace: "on-first-retry" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "pnpm exec tsx src/server.ts",
      cwd: "../backend",
      url: "http://localhost:4000/api/v1/health",
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: {
        CORS_ORIGINS: "http://localhost:3000",
        REVALIDATE_SECRET: SECRET,
        FRONTEND_REVALIDATE_URL: "http://localhost:3000/api/revalidate",
        MAIL_PROVIDER: "console",
        STORAGE_PROVIDER: "local",
        // The admin walkthrough opens every page several times in a row: more than a person would in a minute.
        RATE_LIMIT_GLOBAL_MAX: "1000",
      },
    },
    {
      command: "pnpm build && pnpm start",
      url: "http://localhost:3000/admin/login",
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: {
        // CI sets NODE_ENV=development for the backend; `next build` refuses to run with it.
        NODE_ENV: "production",
        API_URL: "http://localhost:4000",
        NEXT_PUBLIC_API_URL: "http://localhost:4000",
        REVALIDATE_SECRET: SECRET,
      },
    },
  ],
});
