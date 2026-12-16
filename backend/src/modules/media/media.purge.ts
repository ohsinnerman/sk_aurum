import type { FastifyBaseLogger } from "fastify";
import type { MediaAsset, PrismaClient } from "../../generated/prisma/client.js";
import type { StorageProvider } from "../../lib/storage/types.js";
import { readVariants } from "./media.mapper.js";

export type MediaPurger = (
  assets: Array<Pick<MediaAsset, "id" | "publicId" | "variants">>,
) => Promise<void>;

/**
 * Deletes MediaAsset rows and then their stored files. Storage failures are logged, not thrown:
 * a leftover file is harmless, while a row pointing at a missing file would show a broken image.
 */
export function createMediaPurger(
  prisma: PrismaClient,
  storage: StorageProvider,
  log: Pick<FastifyBaseLogger, "warn">,
): MediaPurger {
  return async (assets) => {
    if (assets.length === 0) return;
    await prisma.mediaAsset.deleteMany({ where: { id: { in: assets.map((a) => a.id) } } });
    for (const asset of assets) {
      const keys = new Set([asset.publicId, ...readVariants(asset.variants).map((v) => v.key)]);
      for (const key of keys) {
        try {
          await storage.delete(key);
        } catch (err) {
          log.warn({ err, key }, "could not delete stored file");
        }
      }
    }
  };
}
