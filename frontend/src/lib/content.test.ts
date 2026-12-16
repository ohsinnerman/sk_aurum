import { describe, expect, it } from "vitest";
import {
  blockSteps,
  blockString,
  blockStrings,
  categoryWhatsAppText,
  formatDate,
  pad2,
  telHref,
} from "./content";
import { whatsappLink } from "./config/site.config";
import { extractHeadings, parseInline, parseMarkdown, splitLeadingQuote } from "./markdown";
import { fallback } from "./api-client";

describe("content helpers", () => {
  it("builds the category WhatsApp text", () => {
    expect(categoryWhatsAppText("Electronics")).toBe(
      "Hello SK AURUM, I would like to know more about Electronics.",
    );
    expect(categoryWhatsAppText("Electronics", "Phone X")).toBe(
      "Hello SK AURUM, I would like to know more about Phone X in Electronics.",
    );
  });

  it("encodes the prefill into the wa.me link", () => {
    const href = whatsappLink(categoryWhatsAppText("Fashion & Lifestyle"));
    expect(href.startsWith("https://wa.me/919380658749?text=")).toBe(true);
    expect(decodeURIComponent(href.split("text=")[1] ?? "")).toBe(
      "Hello SK AURUM, I would like to know more about Fashion & Lifestyle.",
    );
  });

  it("reads loosely typed blocks safely", () => {
    const blocks = fallback.content.blocks;
    expect(blockString(blocks, "missing", "x")).toBe("x");
    expect(blockStrings(blocks, "home.marquee")).toHaveLength(5);
    expect(blockSteps(blocks)).toHaveLength(4);
    expect(blockSteps({ "futurePlans.steps": [{ title: 1 }] })).toEqual([]);
  });

  it("formats phone, date and index", () => {
    expect(telHref("+91 9380658749")).toBe("tel:+919380658749");
    expect(formatDate("2026-12-16")).toBe("16 December 2026");
    expect(formatDate("nope")).toBe("nope");
    expect(pad2(0)).toBe("01");
  });
});

describe("markdown", () => {
  const body = fallback.content.blocks["privacy.body"] as string;

  it("splits the draft callout and extracts the table of contents", () => {
    const { quote, rest } = splitLeadingQuote(body);
    expect(quote).toMatch(/^Draft only/);
    const toc = extractHeadings(rest);
    expect(toc[0]).toEqual({ id: "who-we-are", text: "Who we are" });
    expect(toc.length).toBeGreaterThanOrEqual(6);
  });

  it("never turns raw HTML or javascript: links into markup", () => {
    const nodes = parseInline(
      "<script>x</script> [bad](javascript:alert(1)) [ok](https://a.example)",
    );
    expect(nodes.some((n) => n.type === "link" && n.href.startsWith("javascript"))).toBe(false);
    expect(nodes.some((n) => n.type === "link" && n.href === "https://a.example")).toBe(true);
    expect(parseMarkdown("<div>hi</div>")[0]).toMatchObject({ type: "paragraph" });
  });
});
