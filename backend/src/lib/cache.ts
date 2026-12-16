import { createHash } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { LRUCache } from "lru-cache";

export interface CacheEntry<T = unknown> {
  body: T;
  /** Weak ETag of the serialised body. */
  etag: string;
}

export function weakEtag(body: unknown): string {
  const hash = createHash("sha1").update(JSON.stringify(body)).digest("base64url");
  return `W/"${hash}"`;
}

/**
 * In-memory LRU for public GET bodies. Entries are cleared on any admin write (content, settings,
 * categories, items, media, publish). The short TTL only bounds staleness if the DB is edited
 * outside the API.
 */
export class ResponseCache {
  private readonly lru: LRUCache<string, CacheEntry<unknown>>;

  constructor(opts: { max?: number; ttlMs?: number } = {}) {
    this.lru = new LRUCache<string, CacheEntry<unknown>>({
      max: opts.max ?? 200,
      ttl: opts.ttlMs ?? 5 * 60_000,
    });
  }

  /** Returns the cached entry or loads and stores it. */
  async getOrLoad<T>(key: string, loader: () => Promise<T>): Promise<CacheEntry<T>> {
    // The key determines the body type: callers always load the same shape for a given key.
    const hit = this.lru.get(key) as CacheEntry<T> | undefined;
    if (hit) return hit;
    const body = await loader();
    const entry: CacheEntry<T> = { body, etag: weakEtag(body) };
    this.lru.set(key, entry);
    return entry;
  }

  clear(): void {
    this.lru.clear();
  }

  get size(): number {
    return this.lru.size;
  }
}

/** True when If-None-Match lists the ETag (weak comparison) or is `*`. */
export function etagMatches(header: string | undefined, etag: string): boolean {
  if (!header) return false;
  if (header.trim() === "*") return true;
  const strip = (v: string) => v.trim().replace(/^W\//, "");
  const target = strip(etag);
  return header.split(",").some((candidate) => strip(candidate) === target);
}

export const PUBLIC_CACHE_CONTROL = "public, max-age=60, stale-while-revalidate=300";

/** Sends a cached `{ data }` body with Cache-Control + ETag, or 304 when the client is current. */
export function sendCached<T>(
  req: FastifyRequest,
  reply: FastifyReply,
  entry: CacheEntry<T>,
): T | FastifyReply {
  void reply.header("Cache-Control", PUBLIC_CACHE_CONTROL).header("ETag", entry.etag);
  if (etagMatches(req.headers["if-none-match"], entry.etag)) {
    return reply.code(304).send();
  }
  return entry.body;
}
