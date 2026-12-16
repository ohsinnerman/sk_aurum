import { z } from "zod";
import { dataEnvelope, listEnvelope } from "../../lib/envelope.js";
import { paginationQuerySchema } from "../../lib/pagination.js";

/** Mirrors frontend/src/lib/schemas.ts; tests/contract/schemas.contract.test.ts keeps them equal. */
const PHONE_RE = /^[0-9 +\-()]{7,20}$/;

export const enquiryBody = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().max(254).email(),
  phone: z.string().trim().regex(PHONE_RE).optional(),
  categorySlug: z.string().trim().min(1).max(80).optional(),
  message: z.string().trim().min(10).max(2000),
  consentAck: z.boolean(),
  /** Honeypot. Any non-empty value is silently discarded (so it must parse). */
  website: z.string().max(500),
  startedAt: z.number().int().nonnegative(),
});
export type EnquiryBody = z.infer<typeof enquiryBody>;

export const enquiryHeaders = z.object({
  "idempotency-key": z.string().min(8).max(128).optional(),
});

export const receivedResponse = dataEnvelope(
  z.object({ id: z.string(), status: z.literal("received") }),
);

// ---- admin ----

export const enquiryStatusSchema = z.enum(["NEW", "READ", "REPLIED", "ARCHIVED"]);

export const adminEnquirySchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  categoryId: z.string().nullable(),
  categoryName: z.string().nullable(),
  message: z.string(),
  source: z.enum(["FORM", "WHATSAPP_CLICK"]),
  status: enquiryStatusSchema,
  consentAck: z.boolean(),
  emailFailed: z.boolean(),
  emailAttempts: z.number(),
  createdAt: z.string(),
});

export const enquiryListQuery = paginationQuerySchema.extend({
  status: enquiryStatusSchema.optional(),
  q: z.string().trim().min(1).max(100).optional(),
});

export const enquiryExportQuery = z.object({
  status: enquiryStatusSchema.optional(),
  q: z.string().trim().min(1).max(100).optional(),
});

export const enquiryIdParams = z.object({ id: z.string().min(1).max(40) });
export const updateStatusBody = z.object({ status: enquiryStatusSchema });
export const deleteByEmailBody = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
});

export const adminEnquiryResponse = dataEnvelope(adminEnquirySchema);
export const adminEnquiriesResponse = listEnvelope(adminEnquirySchema);
export const deleteByEmailResponse = dataEnvelope(
  z.object({ enquiriesDeleted: z.number(), careerInterestsDeleted: z.number() }),
);
export const retryEmailResponse = dataEnvelope(
  z.object({ attempted: z.number(), succeeded: z.number(), failed: z.number() }),
);
