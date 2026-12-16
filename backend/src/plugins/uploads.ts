import { mkdirSync } from "node:fs";
import path from "node:path";
import fastifyStatic from "@fastify/static";
import fp from "fastify-plugin";

/**
 * Serves LocalStorage files at /uploads/*. Registered only when STORAGE_PROVIDER=local (with
 * Cloudinary the files live on Cloudinary's CDN). File names are random and never change, so
 * responses are cached for a year.
 */
export const uploadsPlugin = fp<{ dir: string }>(
  async (app, opts) => {
    const root = path.resolve(opts.dir);
    mkdirSync(root, { recursive: true });
    await app.register(fastifyStatic, {
      root,
      prefix: "/uploads/",
      index: false,
      list: false,
      dotfiles: "deny",
      decorateReply: false,
      maxAge: "365d",
      immutable: true,
      acceptRanges: false,
      cacheControl: true,
      setHeaders: (reply) => {
        void reply.header("X-Content-Type-Options", "nosniff");
        void reply.header("Cross-Origin-Resource-Policy", "cross-origin");
      },
    });
  },
  { name: "uploads" },
);
