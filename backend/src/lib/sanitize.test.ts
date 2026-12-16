import { describe, expect, it } from "vitest";
import { sanitizeMarkdown, sanitizeText } from "./sanitize.js";

describe("sanitizeText", () => {
  it("strips all HTML including script contents", () => {
    expect(sanitizeText("<b>Hi</b> <script>alert(1)</script>there")).toBe("Hi there");
    expect(sanitizeText('<img src=x onerror="alert(1)">ok')).toBe("ok");
    expect(sanitizeText("<a href='javascript:alert(1)'>click</a>")).toBe("click");
  });

  it("never lets a literal < reopen a tag", () => {
    const out = sanitizeText("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(out).not.toContain("<script");
  });

  it("normalises whitespace and trims", () => {
    expect(sanitizeText("  a \t b \n\n c  ")).toBe("a b c");
  });

  it("keeps ampersands and removes control characters", () => {
    expect(sanitizeText("Tom & Jerry\u0000\u0007")).toBe("Tom & Jerry");
  });

  it("can keep line breaks", () => {
    expect(sanitizeText("line one  \r\n\r\n\r\n\r\nline   two", { multiline: true })).toBe(
      "line one\n\nline two",
    );
  });
});

describe("sanitizeMarkdown", () => {
  it("keeps Markdown syntax", () => {
    const md = "## Title\n\n- item **bold**\n\n> quote & more\n\n[link](https://example.com)";
    expect(sanitizeMarkdown(md)).toBe(md);
  });

  it("strips raw HTML", () => {
    expect(sanitizeMarkdown("# Hi\n<script>alert(1)</script>\n<div onclick=x>text</div>")).toBe(
      "# Hi\n\ntext",
    );
  });

  it("collapses runaway blank lines and trailing spaces", () => {
    expect(sanitizeMarkdown("a   \n\n\n\n\n\nb\n")).toBe("a\n\n\nb");
  });
});
