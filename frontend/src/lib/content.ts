import type { FuturePlanStep } from "./types";

/**
 * Typed readers for the loosely typed `blocks` record from GET /content. Every reader degrades to an empty value
 * so a partial CMS never throws during rendering.
 */

export function blockString(blocks: Record<string, unknown>, key: string, fallback = ""): string {
  const v = blocks[key];
  return typeof v === "string" && v.trim() !== "" ? v : fallback;
}

export function blockStrings(blocks: Record<string, unknown>, key: string): string[] {
  const v = blocks[key];
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

export function blockSteps(
  blocks: Record<string, unknown>,
  key = "futurePlans.steps",
): FuturePlanStep[] {
  const v = blocks[key];
  if (!Array.isArray(v)) return [];
  return v.flatMap((s) => {
    if (s && typeof s === "object") {
      const { title, body } = s as Record<string, unknown>;
      if (typeof title === "string" && typeof body === "string") return [{ title, body }];
    }
    return [];
  });
}

/** Prefilled WhatsApp message for a category page (and the chosen item, when there is one). */
export function categoryWhatsAppText(categoryName: string, itemName?: string | null): string {
  return itemName
    ? `Hello SK AURUM, I would like to know more about ${itemName} in ${categoryName}.`
    : `Hello SK AURUM, I would like to know more about ${categoryName}.`;
}

/** "+91 9380658749" -> "tel:+919380658749". */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** "2026-12-16" -> "16 December 2026" (UTC, so server and browser agree). Falls back to the raw string. */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/** Two-digit index: 0 -> "01". */
export const pad2 = (n: number): string => String(n + 1).padStart(2, "0");
