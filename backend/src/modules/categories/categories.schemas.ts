import { z } from "zod";
import { dataEnvelope, listEnvelope } from "../../lib/envelope.js";
import { adminMediaSchema, publicMediaSchema } from "../media/media.schemas.js";

export const ICON_KEYS = [
  "home-appliances",
  "beauty-personal-care",
  "electronics",
  "groceries-daily-essentials",
  "kitchen-household",
  "fashion-lifestyle",
] as const;
export const iconKeySchema = z.enum(ICON_KEYS);

const slugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, digits and hyphens");

export const categorySummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  iconKey: iconKeySchema,
  sortOrder: z.number(),
  seoTitle: z.string().nullable(),
  seoDescription: z.string().nullable(),
  coverImage: publicMediaSchema.nullable(),
});

export const productItemSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  sortOrder: z.number(),
  media: z.array(publicMediaSchema),
});

export const categoryDetailSchema = categorySummarySchema.extend({
  items: z.array(productItemSchema),
  media: z.array(publicMediaSchema),
});

export const categoriesResponse = dataEnvelope(z.array(categorySummarySchema));
export const categoryDetailResponse = dataEnvelope(categoryDetailSchema);
export const categorySlugParams = z.object({ slug: slugSchema });

// ---- admin ----

export const idParams = z.object({ id: z.string().min(1).max(40) });

export const adminCategorySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  iconKey: iconKeySchema,
  sortOrder: z.number(),
  isPublished: z.boolean(),
  seoTitle: z.string().nullable(),
  seoDescription: z.string().nullable(),
  itemCount: z.number(),
  media: z.array(adminMediaSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const nullableText = (max: number) => z.string().trim().max(max).nullable();

export const createCategoryBody = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugSchema.optional(),
  description: z.string().trim().min(1).max(500),
  iconKey: iconKeySchema,
  seoTitle: nullableText(70).optional(),
  seoDescription: nullableText(200).optional(),
  isPublished: z.boolean().default(true),
});

export const updateCategoryBody = z
  .object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().min(1).max(500),
    iconKey: iconKeySchema,
    seoTitle: nullableText(70),
    seoDescription: nullableText(200),
    isPublished: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export const reorderBody = z.object({ ids: z.array(z.string().min(1).max(40)).min(1).max(200) });

export const adminCategoryResponse = dataEnvelope(adminCategorySchema);
export const adminCategoriesResponse = listEnvelope(adminCategorySchema);
export const orderResponse = dataEnvelope(z.object({ ids: z.array(z.string()) }));
export const deletedResponse = dataEnvelope(z.object({ id: z.string() }));
