import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * CI contrast check (brief 4.2, amended). Token values are read from globals.css so the test cannot drift from
 * the real palette. WCAG 2.x relative-luminance formula.
 */
const css = readFileSync(join(__dirname, "globals.css"), "utf8");

function token(name: string): string {
  const m = new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`).exec(css);
  if (!m) throw new Error(`token ${name} not found in globals.css`);
  return m[1]!;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const NORMAL = 4.5; // body-size text
const LARGE = 3; // 24px+ (or 18.66px+ bold) display text, UI components, focus indicators

/** [foreground, background, minimum, where it is used] */
const pairs: Array<[string, string, number, string]> = [
  ["ink-900", "paper-50", NORMAL, "headings and body on white"],
  ["ink-900", "paper-100", NORMAL, "headings and body on ivory"],
  ["ink-900", "gold-500", NORMAL, "button label on gold fill"],
  ["ink-900", "gold-400", NORMAL, "button label on hover sweep"],
  ["ink-900", "gold-300", NORMAL, "button label on ghost sweep, selection"],
  ["ink-500", "paper-50", NORMAL, "secondary text on white"],
  ["ink-500", "paper-100", NORMAL, "secondary text on ivory"],
  ["gold-800", "paper-50", NORMAL, "eyebrows and small gold text on white"],
  ["gold-800", "paper-100", NORMAL, "eyebrows and small gold text on ivory"],
  ["gold-700", "paper-50", NORMAL, "gold text on white, focus ring"],
  ["gold-700", "paper-100", LARGE, "display gold text on ivory (24px+ only)"],
  ["gold-650", "paper-50", LARGE, "gradient text mid stop on white"],
  ["gold-650", "paper-100", LARGE, "gradient text mid stop on ivory"],
  ["gold-700", "gold-300", LARGE, "category icon on plate tint"],
];

describe("token contrast", () => {
  it.each(pairs)("%s on %s is at least %s:1 (%s)", (fg, bg, min) => {
    expect(ratio(token(fg), token(bg))).toBeGreaterThanOrEqual(min);
  });

  it("every stop of the text gradient is at least 3:1 on white and ivory", () => {
    const block = /--gradient-gold-text:([\s\S]*?);/.exec(css)?.[1] ?? "";
    const stops = [...block.matchAll(/var\(--color-([a-z0-9-]+)\)/g)].map((m) => m[1]!);
    expect(stops.length).toBeGreaterThanOrEqual(3);
    for (const stop of stops) {
      expect(ratio(token(stop), token("paper-50"))).toBeGreaterThanOrEqual(LARGE);
      expect(ratio(token(stop), token("paper-100"))).toBeGreaterThanOrEqual(LARGE);
    }
  });

  it("documents why bright gold never carries text", () => {
    expect(ratio(token("gold-500"), token("paper-50"))).toBeLessThan(LARGE);
  });
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(tsx?|css)$/.test(name) && !/\.test\./.test(name) ? [full] : [];
  });
}

describe("light-theme guardrails", () => {
  const src = join(__dirname, "..");
  const forbidden: Array<[RegExp, string]> = [
    [/\bbg-ink-\d+/, "black fill (black is text and thin lines only)"],
    [/\bbg-black\b/, "black fill"],
    [/\btext-paper-\d+/, "light text colour on a light site"],
    [
      /\btext-gold-(300|400|500|600)\b/,
      "bright gold as text colour (fails 4.5:1 and 3:1 on white)",
    ],
  ];
  const files = sourceFiles(src).filter((f) => !f.endsWith("contrast.test.ts"));
  /** The 8px cursor dot is the one permitted ink fill (a pointer, not a surface). */
  const allowedInkFill = (f: string) => f.endsWith("CustomCursor.tsx");

  it.each(forbidden)("no source uses %s", (pattern, why) => {
    const hits = files.filter(
      (f) =>
        pattern.test(readFileSync(f, "utf8")) && !(why.startsWith("black") && allowedInkFill(f)),
    );
    expect(hits, why).toEqual([]);
  });
});
