import { z } from "zod";
import { dataEnvelope } from "../../lib/envelope.js";

export const siteSettingsSchema = z.object({
  brandName: z.literal("SK AURUM"),
  companySuffix: z.string(),
  phone: z.string(),
  email: z.string(),
  whatsappNumber: z.string(),
  social: z.object({
    instagram: z.string(),
    facebook: z.string(),
    youtube: z.string(),
    linkedin: z.string(),
    x: z.string(),
  }),
  analyticsEnabled: z.boolean(),
});

export const publicContentResponse = dataEnvelope(
  z.object({
    blocks: z.record(z.string(), z.unknown()),
    settings: siteSettingsSchema,
    publishedAt: z.string().nullable(),
  }),
);

export const contentKeyParams = z.object({ key: z.string().min(1).max(80) });

export const contentBlockSchema = z.object({
  key: z.string(),
  kind: z.enum(["text", "markdown", "list", "steps", "date"]),
  value: z.unknown(),
  updatedBy: z.string().nullable(),
  updatedAt: z.string(),
});

export const contentBlockResponse = dataEnvelope(contentBlockSchema);
export const contentBlocksResponse = dataEnvelope(z.array(contentBlockSchema));

export const updateContentBody = z.object({ value: z.unknown() });
