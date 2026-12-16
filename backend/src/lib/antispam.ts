import { createHash } from "node:crypto";

/** Submissions faster than this after the form rendered are treated as bots. */
export const MIN_FILL_MS = 3000;
/** A client clock this far ahead of ours is clock skew, not a bot: we cannot judge, so we accept. */
export const MAX_CLOCK_SKEW_MS = 5 * 60_000;

export interface BotSignals {
  website: string;
  startedAt: number;
}

/** Honeypot filled in, or form submitted implausibly fast. */
export function looksLikeBot(signals: BotSignals, now: Date): boolean {
  if (signals.website !== "") return true;
  const elapsed = now.getTime() - signals.startedAt;
  return elapsed < MIN_FILL_MS && elapsed >= -MAX_CLOCK_SKEW_MS;
}

/** JSON with object keys sorted, so equal bodies always serialise identically. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export const fingerprint = (value: unknown): string =>
  createHash("sha256").update(stableStringify(value)).digest("hex");

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
