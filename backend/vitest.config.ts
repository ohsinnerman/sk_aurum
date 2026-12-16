import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts", "prisma/**/*.test.ts"],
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
      thresholds: { lines: 85 },
    },
  },
});
