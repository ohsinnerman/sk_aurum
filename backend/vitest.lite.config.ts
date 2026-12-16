/**
 * Runs the whole backend test suite against fastify-lite (cloudflare/lite), the eval-free Fastify subset used by the
 * Cloudflare Worker. Same tests, same application code; only `fastify` and its plugins are swapped.
 *   pnpm --filter backend test:lite
 */
import { fileURLToPath } from "node:url";
import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vitest.config.js";

const lite = (file: string) => fileURLToPath(new URL(`./cloudflare/lite/${file}`, import.meta.url));

export default mergeConfig(
  base,
  defineConfig({
    resolve: {
      alias: [
        { find: /^fastify$/, replacement: lite("fastify.ts") },
        { find: /^@fastify\/cookie$/, replacement: lite("cookie.ts") },
        { find: /^@fastify\/cors$/, replacement: lite("cors.ts") },
        { find: /^@fastify\/helmet$/, replacement: lite("helmet.ts") },
        { find: /^@fastify\/rate-limit$/, replacement: lite("rate-limit.ts") },
        { find: /^@fastify\/multipart$/, replacement: lite("multipart.ts") },
        { find: /^@fastify\/swagger$/, replacement: lite("swagger.ts") },
        { find: /^@fastify\/swagger-ui$/, replacement: lite("noop.ts") },
        { find: /^@fastify\/static$/, replacement: lite("noop.ts") },
      ],
    },
    test: {
      env: { FASTIFY_LITE: "1" },
      coverage: { enabled: false },
    },
  }),
);
