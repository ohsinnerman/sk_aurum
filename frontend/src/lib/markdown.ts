/**
 * A small, safe Markdown subset for CMS copy (no raw HTML is ever interpreted):
 * `##`/`###` headings, paragraphs, `-`/`*` and `1.` lists, `>` quotes, and inline **bold**, *italic*, `code`, [links](url).
 * Links are limited to http(s), mailto, tel and site-relative URLs.
 */

export type MdBlock =
  | { type: "heading"; level: 2 | 3 | 4; text: string; id: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "quote"; text: string };

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "section"
  );
}

export function parseMarkdown(source: string): MdBlock[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: MdBlock[] = [];
  const used = new Map<string, number>();
  const uniqueId = (text: string) => {
    const base = slugify(text);
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    return n === 0 ? base : `${base}-${n + 1}`;
  };

  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push({ type: "paragraph", text: para.join(" ") });
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();
    if (trimmed === "") {
      flushPara();
      continue;
    }
    const heading = /^(#{2,4})\s+(.+?)\s*#*$/.exec(trimmed);
    if (heading) {
      flushPara();
      const level = (heading[1] ?? "##").length as 2 | 3 | 4;
      const text = heading[2] ?? "";
      blocks.push({ type: "heading", level, text, id: uniqueId(text) });
      continue;
    }
    if (trimmed.startsWith(">")) {
      flushPara();
      const quote: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        quote.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
        i++;
      }
      i--;
      blocks.push({ type: "quote", text: quote.join(" ").trim() });
      continue;
    }
    const bullet = /^([-*]|\d+\.)\s+/.exec(trimmed);
    if (bullet) {
      flushPara();
      const ordered = /\d/.test(bullet[1] ?? "");
      const items: string[] = [];
      while (i < lines.length) {
        const m = /^([-*]|\d+\.)\s+(.*)$/.exec((lines[i] ?? "").trim());
        if (!m || /\d/.test(m[1] ?? "") !== ordered) break;
        items.push(m[2] ?? "");
        i++;
      }
      i--;
      blocks.push({ type: "list", ordered, items });
      continue;
    }
    para.push(trimmed);
  }
  flushPara();
  return blocks;
}

/** Headings of one level (default `##`) for a table of contents. */
export function extractHeadings(
  source: string,
  level: 2 | 3 | 4 = 2,
): { id: string; text: string }[] {
  return parseMarkdown(source).flatMap((b) =>
    b.type === "heading" && b.level === level ? [{ id: b.id, text: b.text }] : [],
  );
}

/** If the document opens with a `>` quote, split it off (used for the privacy "Draft only" callout). */
export function splitLeadingQuote(source: string): { quote: string | null; rest: string } {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length && (lines[i] ?? "").trim() === "") i++;
  if (!(lines[i] ?? "").trim().startsWith(">")) return { quote: null, rest: source };
  const quote: string[] = [];
  while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
    quote.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
    i++;
  }
  return { quote: quote.join(" ").trim(), rest: lines.slice(i).join("\n") };
}

export type InlineNode =
  | { type: "text"; value: string }
  | { type: "strong" | "em" | "code"; value: string }
  | { type: "link"; value: string; href: string };

const SAFE_HREF = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i;
const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;

export function parseInline(text: string): InlineNode[] {
  const out: InlineNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ type: "text", value: text.slice(last, idx) });
    const tok = m[0];
    if (tok.startsWith("**")) out.push({ type: "strong", value: tok.slice(2, -2) });
    else if (tok.startsWith("`")) out.push({ type: "code", value: tok.slice(1, -1) });
    else if (tok.startsWith("[")) {
      const lm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok);
      const href = lm?.[2] ?? "";
      if (lm && SAFE_HREF.test(href)) out.push({ type: "link", value: lm[1] ?? "", href });
      else out.push({ type: "text", value: lm?.[1] ?? tok });
    } else out.push({ type: "em", value: tok.slice(1, -1) });
    last = idx + tok.length;
  }
  if (last < text.length) out.push({ type: "text", value: text.slice(last) });
  return out;
}
