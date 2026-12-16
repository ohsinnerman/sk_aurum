import { z } from "zod";
import { dataEnvelope, listEnvelope } from "../../lib/envelope.js";
import { paginationQuerySchema } from "../../lib/pagination.js";

export const publicMediaSchema = z.object({
  id: z.string(),
  url: z.string(),
  alt: z.string(),
  width: z.number(),
  height: z.number(),
  blurDataUrl: z.string().nullable(),
});

export const adminMediaSchema = publicMediaSchema.extend({
  mimeType: z.string(),
  bytes: z.number(),
  variants: z.array(z.object({ width: z.number(), height: z.number(), url: z.string() })),
  createdAt: z.string(),
});

export const mediaIdParams = z.object({ id: z.string().min(1).max(40) });

/** Text fields of the multipart upload (the file part is validated separately). */
export const uploadFieldsSchema = z.object({
  alt: z.string().trim().min(1, "Alt text is required").max(300),
  categoryId: z.string().trim().min(1).max(40).optional(),
  itemId: z.string().trim().min(1).max(40).optional(),
});

export const updateMediaBody = z.object({ alt: z.string().trim().min(1).max(300) });

export const mediaListQuery = paginationQuerySchema.extend({
  categoryId: z.string().max(40).optional(),
  itemId: z.string().max(40).optional(),
});

export const mediaResponse = dataEnvelope(adminMediaSchema);
export const mediaListResponse = listEnvelope(adminMediaSchema);

/** PUT .../media/order: the full ordered list of media ids of the gallery. */
export const reorderMediaBody = z.object({
  ids: z.array(z.string().min(1).max(40)).min(1).max(200),
});
