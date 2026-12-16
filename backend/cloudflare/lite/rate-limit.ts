/**
 * Stand-in for @fastify/rate-limit (LocalStore semantics): fixed windows starting at the first hit, one shared store
 * for the global limit, a separate store per route that sets its own `config.rateLimit`, the same response headers,
 * and errorResponseBuilder for the 429.
 *
 * On Cloudflare Workers the counters live in the memory of one Worker instance, so limits are per instance (best
 * effort): Cloudflare may run several instances, and they restart. Login also has a per-account lockout in the
 * database, which is not affected.
 */
import fp from "fastify-plugin";

interface Entry {
  count: number;
  start: number;
}

const UNITS: Record<string, number> = {
  ms: 1,
  millisecond: 1,
  milliseconds: 1,
  s: 1000,
  second: 1000,
  seconds: 1000,
  m: 60_000,
  minute: 60_000,
  minutes: 60_000,
  h: 3_600_000,
  hour: 3_600_000,
  hours: 3_600_000,
  d: 86_400_000,
  day: 86_400_000,
  days: 86_400_000,
};

export function parseWindow(value: unknown): number {
  if (typeof value === "number") return Math.trunc(value);
  const m = /^\s*(\d+(?:\.\d+)?)\s*([a-z]+)\s*$/i.exec(String(value));
  if (!m) return 60_000;
  return Math.trunc(Number(m[1]) * (UNITS[m[2].toLowerCase()] ?? 60_000));
}

const MAX_KEYS = 5000;

class Store {
  private map = new Map<string, Entry>();
  incr(key: string, windowMs: number): { current: number; ttl: number } {
    const now = Date.now();
    let e = this.map.get(key);
    if (!e || e.start + windowMs <= now) {
      e = { count: 0, start: now };
      this.map.delete(key);
      if (this.map.size >= MAX_KEYS) this.map.delete(this.map.keys().next().value as string);
    }
    e.count += 1;
    this.map.set(key, e);
    return { current: e.count, ttl: windowMs - (now - e.start) };
  }
}

export default fp(
  async (app: any, opts: any) => {
    const kRan = Symbol("lite.rateLimitRan");
    const globalStore = new Store();
    const base = {
      max: opts.max ?? 1000,
      timeWindow: opts.timeWindow ?? 60_000,
      keyGenerator: opts.keyGenerator ?? ((req: any) => req.ip),
      hook: opts.hook ?? "onRequest",
      errorResponseBuilder: opts.errorResponseBuilder,
    };

    const hookFor = (params: typeof base, store: Store) => async (req: any, reply: any) => {
      if (req[kRan]) return;
      req[kRan] = true;
      const key = await params.keyGenerator(req);
      const windowMs = parseWindow(params.timeWindow);
      const { current, ttl } = store.incr(String(key), windowMs);
      const ttlSeconds = Math.ceil(ttl / 1000);
      reply.header("x-ratelimit-limit", String(params.max));
      if (current <= params.max) {
        reply.header("x-ratelimit-remaining", String(Math.max(0, params.max - current)));
        reply.header("x-ratelimit-reset", String(ttlSeconds));
        return;
      }
      reply.header("x-ratelimit-remaining", "0");
      reply.header("x-ratelimit-reset", String(ttlSeconds));
      reply.header("retry-after", String(ttlSeconds));
      const ctx = {
        statusCode: 429,
        ban: false,
        max: params.max,
        ttl,
        after: `${ttlSeconds} seconds`,
      };
      if (params.errorResponseBuilder) throw params.errorResponseBuilder(req, ctx);
      throw Object.assign(new Error(`Rate limit exceeded, retry in ${ttlSeconds} seconds`), {
        statusCode: 429,
      });
    };

    app.addHook("onRoute", (routeOptions: any) => {
      const own = routeOptions.config?.rateLimit;
      if (own === false) return;
      let handler;
      let hook = base.hook;
      if (own && typeof own === "object") {
        const params = { ...base, ...own };
        hook = params.hook;
        handler = hookFor(params, new Store());
      } else if (opts.global !== false) {
        handler = hookFor(base, globalStore);
      } else {
        return;
      }
      const existing = routeOptions[hook];
      routeOptions[hook] = existing === undefined ? [handler] : [existing].flat().concat(handler);
    });
  },
  { name: "@fastify/rate-limit" },
);
