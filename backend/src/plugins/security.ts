import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import fp from "fastify-plugin";

export interface SecurityOptions {
  corsOrigins: string[];
  production: boolean;
}

export const securityPlugin = fp<SecurityOptions>(
  async (app, opts) => {
    await app.register(helmet, {
      // JSON API: nothing may load or embed anything. /docs overrides this with its own CSP.
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'none'"],
          baseUri: ["'none'"],
          formAction: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      // Uploaded images are embedded by the frontend, which is on another origin.
      crossOriginResourcePolicy: { policy: "cross-origin" },
      hsts: opts.production ? { maxAge: 15552000, includeSubDomains: true } : false,
    });

    const allowed = new Set(opts.corsOrigins);
    await app.register(cors, {
      // Disallowed origins get no CORS headers at all (browser blocks the response).
      origin: (origin, cb) => cb(null, origin ? allowed.has(origin) : false),
      credentials: true,
      methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-CSRF-Token",
        "Idempotency-Key",
        "X-Request-Id",
      ],
      exposedHeaders: ["X-Request-Id", "ETag", "Retry-After"],
      maxAge: 600,
    });
  },
  { name: "security" },
);
