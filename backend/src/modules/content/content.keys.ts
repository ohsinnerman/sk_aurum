import { z } from "zod";
import { sanitizeMarkdown, sanitizeText } from "../../lib/sanitize.js";

export type ContentKind = "text" | "markdown" | "list" | "steps" | "date";

const plain = (max: number) =>
  z
    .string()
    .max(max * 4)
    .transform((v) => sanitizeText(v))
    .pipe(z.string().min(1, "Must not be empty").max(max));

const markdown = (max: number) =>
  z
    .string()
    .max(max * 2)
    .transform((v) => sanitizeMarkdown(v))
    .pipe(z.string().min(1, "Must not be empty").max(max));

const list = (itemMax: number, maxItems: number) => z.array(plain(itemMax)).min(1).max(maxItems);

const steps = z
  .array(z.object({ title: plain(100), body: plain(300) }).strict())
  .min(1)
  .max(8);

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z)?$/, "Use an ISO date, e.g. 2026-12-16")
  .refine((v) => !Number.isNaN(Date.parse(v)), "Not a real date");

export interface ContentKeySpec {
  kind: ContentKind;
  schema: z.ZodType<unknown>;
}

/** Every key in docs/API_CONTRACT.md "Content block keys", with the shape its value must have. */
export const CONTENT_KEYS: Record<string, ContentKeySpec> = {
  "home.hero.eyebrow": { kind: "text", schema: plain(80) },
  "home.hero.headline": { kind: "text", schema: plain(160) },
  "home.hero.tagline": { kind: "text", schema: plain(200) },
  "home.marquee": { kind: "list", schema: list(60, 12) },
  "about.body": { kind: "markdown", schema: markdown(5000) },
  vision: { kind: "markdown", schema: markdown(2000) },
  mission: { kind: "markdown", schema: markdown(2000) },
  "whyChoose.items": { kind: "list", schema: list(160, 10) },
  "futurePlans.body": { kind: "markdown", schema: markdown(3000) },
  "futurePlans.steps": { kind: "steps", schema: steps },
  "closing.headline": { kind: "text", schema: plain(160) },
  "founder.bio": { kind: "markdown", schema: markdown(3000) },
  "careers.intro": { kind: "markdown", schema: markdown(2000) },
  "careers.emptyState": { kind: "text", schema: plain(300) },
  "privacy.body": { kind: "markdown", schema: markdown(50_000) },
  "privacy.updatedAt": { kind: "date", schema: isoDate },
};

export const isKnownContentKey = (key: string): boolean =>
  Object.prototype.hasOwnProperty.call(CONTENT_KEYS, key);
