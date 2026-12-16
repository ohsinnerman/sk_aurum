import { z } from "zod";
import { dataEnvelope, listEnvelope } from "../../lib/envelope.js";
import { paginationQuerySchema } from "../../lib/pagination.js";

/** Mirrors frontend/src/lib/schemas.ts; tests/contract/schemas.contract.test.ts keeps them equal. */
export const careerInterestBody = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().max(254).email(),
  roleInterest: z.string().trim().min(2).max(120),
  message: z.string().trim().min(10).max(2000),
  resumeUrl: z
    .string()
    .trim()
    .url()
    .refine((v) => v.startsWith("https://"), "The link must start with https://")
    .optional(),
  openingId: z.string().trim().min(1).max(40).optional(),
  /** Honeypot. Any non-empty value is silently discarded (so it must parse). */
  website: z.string().max(500),
  startedAt: z.number().int().nonnegative(),
});
export type CareerInterestBody = z.infer<typeof careerInterestBody>;

export const openingSchema = z.object({
  id: z.string(),
  title: z.string(),
  location: z.string(),
  type: z.string(),
  description: z.string(),
  createdAt: z.string(),
});

export const openingsResponse = dataEnvelope(z.array(openingSchema));
export const receivedResponse = dataEnvelope(
  z.object({ id: z.string(), status: z.literal("received") }),
);

// ---- admin ----

export const adminOpeningSchema = openingSchema.extend({
  isActive: z.boolean(),
  updatedAt: z.string(),
  interestCount: z.number(),
});

export const openingIdParams = z.object({ id: z.string().min(1).max(40) });

export const createOpeningBody = z.object({
  title: z.string().trim().min(2).max(120),
  location: z.string().trim().min(1).max(120),
  type: z.string().trim().min(1).max(60),
  description: z.string().trim().min(1).max(4000),
  isActive: z.boolean().default(true),
});

export const updateOpeningBody = z
  .object({
    title: z.string().trim().min(2).max(120),
    location: z.string().trim().min(1).max(120),
    type: z.string().trim().min(1).max(60),
    description: z.string().trim().min(1).max(4000),
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Provide at least one field to update");

export const openingListQuery = paginationQuerySchema;
export const adminOpeningResponse = dataEnvelope(adminOpeningSchema);
export const adminOpeningsResponse = listEnvelope(adminOpeningSchema);
export const openingDeletedResponse = dataEnvelope(z.object({ id: z.string() }));

export const interestSchema = z.object({
  id: z.string(),
  openingId: z.string().nullable(),
  openingTitle: z.string().nullable(),
  name: z.string(),
  email: z.string(),
  roleInterest: z.string(),
  message: z.string(),
  resumeUrl: z.string().nullable(),
  createdAt: z.string(),
});
export const interestsResponse = listEnvelope(interestSchema);
