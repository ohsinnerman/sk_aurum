/** Stand-in for @fastify/helmet: helmet 8 defaults plus the options this API passes (CSP, CORP, HSTS). */
import fp from "fastify-plugin";

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export default fp(
  async (app: any, opts: any) => {
    const headers: Array<[string, string]> = [];
    const csp = opts.contentSecurityPolicy;
    if (csp !== false && csp?.directives) {
      const value = Object.entries(csp.directives as Record<string, string[]>)
        .map(([k, v]) => `${kebab(k)} ${v.join(" ")}`)
        .join(";");
      headers.push(["content-security-policy", value]);
    }
    headers.push(["cross-origin-opener-policy", "same-origin"]);
    headers.push([
      "cross-origin-resource-policy",
      opts.crossOriginResourcePolicy?.policy ?? "same-origin",
    ]);
    headers.push(["origin-agent-cluster", "?1"]);
    headers.push(["referrer-policy", "no-referrer"]);
    if (opts.hsts) {
      const h = opts.hsts as { maxAge: number; includeSubDomains?: boolean; preload?: boolean };
      headers.push([
        "strict-transport-security",
        `max-age=${h.maxAge}${h.includeSubDomains === false ? "" : "; includeSubDomains"}${h.preload ? "; preload" : ""}`,
      ]);
    }
    headers.push(["x-content-type-options", "nosniff"]);
    headers.push(["x-dns-prefetch-control", "off"]);
    headers.push(["x-download-options", "noopen"]);
    headers.push(["x-frame-options", "SAMEORIGIN"]);
    headers.push(["x-permitted-cross-domain-policies", "none"]);
    headers.push(["x-xss-protection", "0"]);
    app.addHook("onRequest", async (_req: any, reply: any) => {
      for (const [k, v] of headers) reply.header(k, v);
    });
  },
  { name: "@fastify/helmet" },
);
