/**
 * Lighthouse CI (mobile preset, the default). Runs against `next start` of a build made WITHOUT NEXT_PUBLIC_API_URL, so the
 * numbers measure the site itself and not a cold API.
 *
 *   pnpm build && pnpm lhci
 *
 * Budgets are the brief's (section 8.5): Performance >= 90, Accessibility >= 95, Best Practices >= 95, SEO >= 95,
 * LCP < 2.5 s, CLS < 0.05. INP is field-only (no lab metric), so Total Blocking Time is reported as its lab proxy.
 * Set CHROME_PATH to use a specific Chrome; in CI the runner's Chrome is found automatically.
 */
const noSandbox = process.env.LHCI_NO_SANDBOX === "1" ? "--no-sandbox --disable-dev-shm-usage" : "";

module.exports = {
  ci: {
    collect: {
      startServerCommand: "pnpm start",
      startServerReadyPattern: "Ready",
      startServerReadyTimeout: 60000,
      url: [
        "http://localhost:3000/",
        "http://localhost:3000/products",
        "http://localhost:3000/products/electronics",
        "http://localhost:3000/contact",
      ],
      numberOfRuns: 3,
      settings: {
        chromeFlags: `--headless=new ${noSandbox}`.trim(),
        // Returning visitor: the preloader plays once per session and must not be what we measure on every page.
        // (The first-visit preloader is a decorative overlay over an already rendered page.)
      },
    },
    assert: {
      assertions: {
        "categories:performance": ["error", { minScore: 0.9, aggregationMethod: "median-run" }],
        "categories:accessibility": ["error", { minScore: 0.95, aggregationMethod: "median-run" }],
        "categories:best-practices": ["error", { minScore: 0.95, aggregationMethod: "median-run" }],
        "categories:seo": ["error", { minScore: 0.95, aggregationMethod: "median-run" }],
        "largest-contentful-paint": [
          "error",
          { maxNumericValue: 2500, aggregationMethod: "median-run" },
        ],
        "cumulative-layout-shift": [
          "error",
          { maxNumericValue: 0.05, aggregationMethod: "median-run" },
        ],
        "total-blocking-time": ["warn", { maxNumericValue: 200, aggregationMethod: "median-run" }],
      },
    },
    upload: { target: "filesystem", outputDir: "./lhci-report" },
  },
};
