/**
 * Test-only stand-in for @fastify/swagger: records routes through onRoute and exposes `app.swagger()` with a
 * `paths` map, so route sweeps (tests/security) still work under fastify-lite. It generates no schemas; the
 * Worker itself never registers swagger (apiDocs: false).
 */
import fp from "fastify-plugin";

export default fp(
  async (app: any) => {
    const paths: Record<string, Record<string, unknown>> = {};
    app.addHook("onRoute", (route: any) => {
      if (route.schema?.hide) return;
      const methods: string[] = [route.method]
        .flat()
        .filter((m: string) => m !== "HEAD" && m !== "OPTIONS");
      const path = String(route.url).replaceAll(/:([A-Za-z0-9_]+)/g, "{$1}");
      for (const m of methods) (paths[path] ??= {})[m.toLowerCase()] = {};
    });
    app.decorate("swagger", () => ({ openapi: "3.0.3", paths }));
  },
  { name: "@fastify/swagger" },
);
