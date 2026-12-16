import { z } from "zod";
import { dataEnvelope, listEnvelope } from "../../lib/envelope.js";
import { paginationQuerySchema } from "../../lib/pagination.js";
import { adminMediaSchema } from "../media/media.schemas.js";

const slugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, digits and hyphens");

export const adminItemSchema = z.object({
  id: z.string(),
  categoryId: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  isPublished: z.boolean(),
  sortOrder: z.number(),
  media: z.array(adminMediaSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const itemsQuery = paginationQuerySchema.extend({
  categoryId: z.string().max(40).optional(),
  published: z.enum(["true", "false"]).optional(),
});

export const createItemBody = z.object({
  categoryId: z.string().min(1).max(40),
  name: z.string().trim().min(2).max(120),
  slug: slugSchema.optional(),
  description: z.string().trim().min(1).max(1000),
  isPublished: z.boolean().default(false),
});

export const updateItemBody = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: slugSchema,
    description: z.string().trim().min(1).max(1000),
    isPublished: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export const reorderItemsBody = z.object({
  categoryId: z.string().min(1).max(40),
  ids: z.array(z.string().min(1).max(40)).min(1).max(500),
});

export const itemResponse = dataEnvelope(adminItemSchema);
export const itemsResponse = listEnvelope(adminItemSchema);
export const itemOrderResponse = dataEnvelope(z.object({ ids: z.array(z.string()) }));
export const itemDeletedResponse = dataEnvelope(z.object({ id: z.string() }));
