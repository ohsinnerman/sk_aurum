import { z } from "zod";
import { dataEnvelope } from "../../lib/envelope.js";
import { siteSettingsSchema } from "../content/content.schemas.js";

const httpsUrlOrEmpty = z.union([
  z.literal(""),
  z
    .string()
    .trim()
    .max(300)
    .url()
    .refine((v) => v.startsWith("https://"), "Must be an https:// URL"),
]);

export const updateSettingsBody = z.object({
  phone: z
    .string()
    .trim()
    .regex(/^[0-9 +\-()]{7,20}$/, "Digits, spaces, +, - and brackets only (7 to 20 characters)"),
  email: z.string().trim().toLowerCase().max(254).email(),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^\d{8,15}$/, "Digits only, including country code"),
  social: z.object({
    instagram: httpsUrlOrEmpty,
    facebook: httpsUrlOrEmpty,
    youtube: httpsUrlOrEmpty,
    linkedin: httpsUrlOrEmpty,
    x: httpsUrlOrEmpty,
  }),
  companySuffix: z.string().trim().max(40),
  analyticsEnabled: z.boolean(),
});

export const settingsResponse = dataEnvelope(siteSettingsSchema);
