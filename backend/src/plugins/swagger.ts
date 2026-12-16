import { readFileSync } from "node:fs";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import fp from "fastify-plugin";
import { jsonSchemaTransform } from "fastify-type-provider-zod";

function readVersion(): string {
  try {
    const pkg = JSON.parse(
      readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
    ) as { version?: string };
    return pkg.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

/** OpenAPI 3 generated from the zod route schemas. UI at /docs, JSON at /docs/json. */
export const swaggerPlugin = fp(
  async (app) => {
    await app.register(swagger, {
      openapi: {
        openapi: "3.0.3",
        info: {
          title: "SK AURUM API",
          description: "REST API for the SK AURUM website and its admin panel.",
          version: readVersion(),
        },
        servers: [{ url: "/" }],
      },
      transform: jsonSchemaTransform,
    });
    await app.register(swaggerUi, {
      routePrefix: "/docs",
      // Generates a CSP with hashes for the UI's inline snippets instead of allowing 'unsafe-inline'.
      staticCSP: true,
      transformStaticCSP: (header) => header,
      uiConfig: { docExpansion: "list", deepLinking: false },
    });
  },
  { name: "swagger" },
);
