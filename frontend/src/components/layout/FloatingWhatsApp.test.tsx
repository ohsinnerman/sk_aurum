import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { mockMatchMedia } from "@/test/match-media";
import { FloatingWhatsApp } from "./FloatingWhatsApp";

beforeEach(() => mockMatchMedia({}));

describe("FloatingWhatsApp", () => {
  it("links to wa.me with prefilled text and has the required accessible name", () => {
    render(<FloatingWhatsApp />);
    const link = screen.getByRole("link", { name: "Chat with SK AURUM on WhatsApp" });
    const href = link.getAttribute("href") ?? "";
    expect(href.startsWith("https://wa.me/919380658749?text=")).toBe(true);
    expect(decodeURIComponent(href.split("?text=")[1] ?? "")).toContain("SK AURUM");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("does not pulse under reduced motion", () => {
    mockMatchMedia({ "prefers-reduced-motion": true });
    const { container } = render(<FloatingWhatsApp />);
    expect(container.querySelector("span[aria-hidden]")).toBeNull();
  });

  it("pulses at most 3 cycles (CSS iteration count)", () => {
    const { container } = render(<FloatingWhatsApp />);
    const pulse = container.querySelector("span[aria-hidden]");
    expect(pulse?.className).toContain("_3]");
  });
});
