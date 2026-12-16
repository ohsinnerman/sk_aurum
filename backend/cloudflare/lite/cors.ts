/** Stand-in for @fastify/cors with an origin callback, credentials, methods, allowed/exposed headers and maxAge. */
import fp from "fastify-plugin";

const join = (v: unknown) => (Array.isArray(v) ? v.join(", ") : String(v));

export default fp(
  async (app: any, opts: any) => {
    const resolveOrigin = (origin: string | undefined): Promise<boolean> =>
      new Promise((resolve, reject) => {
        if (typeof opts.origin !== "function") return resolve(Boolean(opts.origin));
        opts.origin(origin, (err: unknown, allowed: unknown) =>
          err ? reject(err) : resolve(Boolean(allowed)),
        );
      });
    const kAllowed = Symbol("lite.corsAllowed");

    app.addHook("onRequest", async (req: any, reply: any) => {
      const origin = req.headers.origin as string | undefined;
      reply.header("vary", "Origin");
      const allowed = origin ? await resolveOrigin(origin) : false;
      req[kAllowed] = allowed;
      if (!allowed || !origin) return;
      reply.header("access-control-allow-origin", origin);
      if (opts.credentials) reply.header("access-control-allow-credentials", "true");
      if (opts.exposedHeaders)
        reply.header("access-control-expose-headers", join(opts.exposedHeaders));
    });

    app.options("*", async (req: any, reply: any) => {
      if (!req[kAllowed]) return reply.callNotFound();
      if (!req.headers.origin || !req.headers["access-control-request-method"]) {
        return reply.code(400).type("text/plain").send("Invalid Preflight Request");
      }
      if (opts.methods) reply.header("access-control-allow-methods", join(opts.methods));
      reply.header(
        "access-control-allow-headers",
        opts.allowedHeaders
          ? join(opts.allowedHeaders)
          : String(req.headers["access-control-request-headers"] ?? ""),
      );
      if (opts.maxAge !== undefined) reply.header("access-control-max-age", String(opts.maxAge));
      return reply.code(204).send();
    });
  },
  { name: "@fastify/cors" },
);
