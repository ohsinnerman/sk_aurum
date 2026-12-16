import { z } from "zod";

// Zod 4 probes `new Function("")` to enable its JIT fast path. Under our CSP (no 'unsafe-eval') the probe is caught
// but the browser still logs a CSP violation, so turn the JIT off. Form payloads are tiny, so there is no cost.
z.config({ jitless: true });

/**
 * Form schemas. They mirror the request bodies in docs/API_CONTRACT.md exactly;
 * a contract test compares them with the backend.
 */

const PHONE_RE = /^[0-9 +\-()]{7,20}$/;

export const enquirySchema = z.object({
  name: z.string().trim().min(2, "Enter your name (at least 2 characters).").max(100),
  email: z.string().trim().max(254).email("Enter a valid email address."),
  phone: z
    .string()
    .trim()
    .regex(PHONE_RE, "Use 7 to 20 digits, spaces, +, - or brackets.")
    .optional(),
  categorySlug: z.string().trim().min(1).optional(),
  message: z
    .string()
    .trim()
    .min(10, "Tell us a little more (at least 10 characters).")
    .max(2000, "Please keep your message under 2000 characters."),
  consentAck: z.boolean(),
  /** Honeypot: must stay empty. */
  website: z.string().max(0),
  /** Epoch ms when the form was rendered. */
  startedAt: z.number().int().nonnegative(),
});
export type EnquiryInput = z.infer<typeof enquirySchema>;

export const careerInterestSchema = z.object({
  name: z.string().trim().min(2, "Enter your name (at least 2 characters).").max(100),
  email: z.string().trim().max(254).email("Enter a valid email address."),
  roleInterest: z.string().trim().min(2, "Tell us the role you are interested in.").max(120),
  message: z
    .string()
    .trim()
    .min(10, "Tell us a little more (at least 10 characters).")
    .max(2000, "Please keep your message under 2000 characters."),
  resumeUrl: z
    .string()
    .trim()
    .url("Enter a full link starting with https://")
    .refine((v) => v.startsWith("https://"), "The link must start with https://")
    .optional(),
  openingId: z.string().trim().min(1).optional(),
  website: z.string().max(0),
  startedAt: z.number().int().nonnegative(),
});
export type CareerInterestInput = z.infer<typeof careerInterestSchema>;
