import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "src/**/*.test.ts",
      "tests/**/*.test.ts",
      "prisma/**/*.test.ts",
      "cloudflare/**/*.test.ts",
    ],
    globalSetup: ["./tests/global-setup.ts"],
    setupFiles: ["./tests/setup.ts"],
    // All files share one test database, so files run one after another.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "text", "lcov"],
      include: ["src/**/*.ts", "prisma/seed.ts"],
      exclude: [
        "src/generated/**",
        "src/test-utils/**",
        "src/**/*.test.ts",
        "src/server.ts",
        "src/cli/**",
        "src/types/**",
      ],
      thresholds: {
        lines: 85,
        // Auth and the validation / sanitising paths must be fully covered (brief 13.1).
        "src/modules/auth/**": { lines: 100 },
        "src/lib/sanitize.ts": { lines: 100 },
        "src/lib/password.ts": { lines: 100 },
        "src/lib/antispam.ts": { lines: 100 },
        "src/lib/reorder.ts": { lines: 100 },
        "src/lib/csv.ts": { lines: 100 },
        "src/modules/*/*.schemas.ts": { lines: 100 },
        "src/modules/content/content.keys.ts": { lines: 100 },
      },
    },
  },
});
