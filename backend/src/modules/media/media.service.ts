import type { FastifyBaseLogger } from "fastify";
import type { Prisma } from "../../generated/prisma/client.js";
import { AppError, notFound, unsupportedMediaType, validationError } from "../../lib/errors.js";
import { buildMeta, parsePagination } from "../../lib/pagination.js";
import { sanitizeText } from "../../lib/sanitize.js";
import type { StorageProvider } from "../../lib/storage/types.js";
import type { AuditActor, AuditService } from "../audit/audit.service.js";
import { sniffImageType, type ImageProcessor, type ProcessedImage } from "./media.sniff.js";
import { toAdminMedia, type StoredVariant } from "./media.mapper.js";
import type { MediaPurger } from "./media.purge.js";
import type { MediaRepository } from "./media.repository.js";
import { updateMediaBody, uploadFieldsSchema } from "./media.schemas.js";

export interface MediaServiceDeps {
  repo: MediaRepository;
  storage: StorageProvider;
  audit: AuditService;
  invalidate: () => void;
  purgeMedia: MediaPurger;
  log: Pick<FastifyBaseLogger, "warn">;
  processImage: ImageProcessor;
}

export function createMediaService(deps: MediaServiceDeps) {
  const { repo, storage, audit, invalidate, log, processImage } = deps;

  async function cleanUp(stored: StoredVariant[]): Promise<void> {
    for (const v of stored) {
      try {
        await storage.delete(v.key);
      } catch (err) {
        log.warn({ err, key: v.key }, "could not remove partially stored image");
      }
    }
  }

  return {
    /** `file` is the raw uploaded buffer, `fields` the text parts of the multipart body. */
    async upload(file: Buffer | null, fields: Record<string, string>, actor: AuditActor) {
      const parsed = uploadFieldsSchema.safeParse(fields);
      if (!parsed.success) {
        throw validationError(
          "Invalid upload fields",
          parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
        );
      }
      if (!file || file.length === 0) {
        throw validationError("A file is required in the 'file' field", [
          { field: "file", message: "Required" },
        ]);
      }
      const alt = sanitizeText(parsed.data.alt);
      if (alt.length === 0) {
        throw validationError("Alt text is required", [{ field: "alt", message: "Required" }]);
      }
      const { categoryId, itemId } = parsed.data;
      if (categoryId && !(await repo.categoryExists(categoryId))) {
        throw validationError("Category does not exist", [
          { field: "categoryId", message: "Category does not exist" },
        ]);
      }
      if (itemId && !(await repo.itemExists(itemId))) {
        throw validationError("Item does not exist", [
          { field: "itemId", message: "Item does not exist" },
        ]);
      }

      if (!sniffImageType(file)) {
        throw unsupportedMediaType("Only JPEG, PNG, WebP and AVIF images are accepted");
      }
      let processed: ProcessedImage;
      try {
        processed = await processImage(file);
      } catch (err) {
        if (err instanceof AppError) throw err;
        throw unsupportedMediaType("The file is not a readable image");
      }

      const stored: StoredVariant[] = [];
      try {
        for (const v of processed.variants) {
          const put = await storage.put(v.buffer, {
            contentType: processed.contentType,
            extension: processed.extension,
          });
          stored.push({ width: v.width, height: v.height, url: put.url, key: put.key });
        }
      } catch (err) {
        log.warn({ err }, "image storage failed");
        await cleanUp(stored);
        throw new AppError("INTERNAL", "Image storage failed. Nothing was saved.");
      }

      const primary = stored[stored.length - 1];
      const primaryBytes = processed.variants[processed.variants.length - 1];
      if (!primary || !primaryBytes) throw new AppError("INTERNAL", "Image processing failed");

      let asset;
      try {
        asset = await repo.create(
          {
            url: primary.url,
            publicId: primary.key,
            alt,
            width: primary.width,
            height: primary.height,
            mimeType: processed.contentType,
            bytes: primaryBytes.buffer.length,
            blurDataUrl: processed.blurDataUrl,
            variants: stored,
          },
          { categoryId, itemId },
        );
      } catch (err) {
        await cleanUp(stored);
        throw err;
      }
      invalidate();
      await audit.record({
        actor,
        action: "media.upload",
        entity: "MediaAsset",
        entityId: asset.id,
        diff: { alt, categoryId: categoryId ?? null, itemId: itemId ?? null, bytes: asset.bytes },
      });
      return toAdminMedia(asset);
    },

    async list(query: { page: number; pageSize: number; categoryId?: string; itemId?: string }) {
      const page = parsePagination(query);
      const where: Prisma.MediaAssetWhereInput = {
        ...(query.categoryId ? { categories: { some: { categoryId: query.categoryId } } } : {}),
        ...(query.itemId ? { items: { some: { itemId: query.itemId } } } : {}),
      };
      const { rows, total } = await repo.list(where, page.skip, page.take);
      return { items: rows.map(toAdminMedia), meta: buildMeta(page, total) };
    },

    async get(id: string) {
      const asset = await repo.findById(id);
      if (!asset) throw notFound("Media not found");
      return toAdminMedia(asset);
    },

    async updateAlt(id: string, body: unknown, actor: AuditActor) {
      const { alt: rawAlt } = updateMediaBody.parse(body);
      const alt = sanitizeText(rawAlt);
      if (alt.length === 0) {
        throw validationError("Alt text is required", [{ field: "alt", message: "Required" }]);
      }
      const before = await repo.findById(id);
      if (!before) throw notFound("Media not found");
      const updated = await repo.updateAlt(id, alt);
      invalidate();
      await audit.record({
        actor,
        action: "media.update",
        entity: "MediaAsset",
        entityId: id,
        diff: { alt: { from: before.alt, to: alt } },
      });
      return toAdminMedia(updated);
    },

    async remove(id: string, actor: AuditActor) {
      const asset = await repo.findById(id);
      if (!asset) throw notFound("Media not found");
      await deps.purgeMedia([asset]);
      invalidate();
      await audit.record({
        actor,
        action: "media.delete",
        entity: "MediaAsset",
        entityId: id,
        diff: { publicId: asset.publicId },
      });
      return { id };
    },
  };
}
export type MediaService = ReturnType<typeof createMediaService>;
