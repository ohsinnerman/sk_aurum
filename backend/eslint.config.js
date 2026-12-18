import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      ".wrangler/**",
      "coverage/**",
      "src/generated/**",
      "uploads*/**",
      "prisma/migrations/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      // Fastify plugins and handlers are async by convention even without an await.
      "@typescript-eslint/require-await": "off",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-console": ["error", { allow: ["error", "warn"] }],
    },
  },
  { files: ["**/*.js"], ...tseslint.configs.disableTypeChecked },
  {
    // fastify-lite mirrors Fastify's dynamic plugin API (decorators, hooks, raw options), so values are `any` by design.
    files: ["cloudflare/lite/**"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-return": "off",
      // Callback-style hooks reject with whatever the plugin passed, as Fastify does.
      "@typescript-eslint/prefer-promise-reject-errors": "off",
      "@typescript-eslint/no-base-to-string": "off",
      // The Worker logger writes JSON lines to the console (Workers Logs).
      "no-console": "off",
    },
  },
  {
    files: [
      "*.config.ts",
      "*.config.js",
      "prisma/seed.ts",
      "src/cli/**",
      "scripts/**",
      "src/lib/mailer/console.ts",
    ],
    rules: { "no-console": "off" },
  },
);
