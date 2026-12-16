import { randomBytes } from "node:crypto";

/** A cuid-looking id for discarded (spam) submissions, so bots cannot tell them from real ones. */
export function fakeId(): string {
  return `c${randomBytes(12).toString("hex").slice(0, 24)}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
