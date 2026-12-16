// OpenNext adapter config: how the Next.js cache works on Cloudflare Workers.
// - Pages (SSG/ISR output) are cached in R2.
// - Content tags (content, categories, openings) live in D1, so "Publish" in the admin -> /api/revalidate -> revalidateTag works.
// - Time-based ISR (revalidate: 60) is driven by a Durable Object queue.
// See https://opennext.js.org/cloudflare/caching
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";

export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  tagCache: d1NextTagCache,
  queue: doQueue,
});
