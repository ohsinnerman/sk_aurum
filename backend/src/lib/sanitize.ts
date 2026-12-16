import sanitizeHtml from "sanitize-html";

// eslint-disable-next-line no-control-regex -- intentionally strips control characters
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function stripHtml(input: string): string {
  const stripped = sanitizeHtml(input, { allowedTags: [], allowedAttributes: {} });
  // sanitize-html entity-encodes text. Restore & and > (needed for plain text and Markdown
  // blockquotes). "<" stays as "&lt;" so stored text can never reopen a tag.
  return stripped.replaceAll("&gt;", ">").replaceAll("&amp;", "&");
}

export interface SanitizeOptions {
  /** Keep line breaks (collapse 3+ newlines to 2). Default false: everything becomes one line. */
  multiline?: boolean;
}

function normalise(text: string, multiline: boolean): string {
  const cleaned = text.replace(/\r\n?/g, "\n").replace(CONTROL_CHARS, "");
  if (!multiline) return cleaned.replace(/\s+/g, " ").trim();
  return cleaned
    .split("\n")
    .map((line) => line.replace(/[ \t\f\v]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Plain-text input (names, emails, messages): strips ALL HTML, normalises whitespace, trims. */
export function sanitizeText(input: string, opts: SanitizeOptions = {}): string {
  return normalise(stripHtml(input), opts.multiline ?? false);
}

/** Markdown content (admin editor): strips raw HTML but keeps Markdown syntax and line breaks. */
export function sanitizeMarkdown(input: string): string {
  const cleaned = stripHtml(input).replace(/\r\n?/g, "\n").replace(CONTROL_CHARS, "");
  return cleaned
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}
