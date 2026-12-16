import { describe, expect, it } from "vitest";
import {
  legalName,
  mailtoLink,
  overlayNav,
  primaryNav,
  siteConfig,
  socialLinks,
  telLink,
  whatsappLink,
} from "./site.config";

describe("whatsappLink", () => {
  it("returns the bare deep link without text", () => {
    expect(whatsappLink()).toBe("https://wa.me/919380658749");
    expect(whatsappLink("   ")).toBe("https://wa.me/919380658749");
  });
  it("URL-encodes the prefilled text", () => {
    const url = whatsappLink("Hi SK AURUM & team: I'd like details on Kitchen & Household?");
    expect(url).toBe(
      "https://wa.me/919380658749?text=Hi%20SK%20AURUM%20%26%20team%3A%20I'd%20like%20details%20on%20Kitchen%20%26%20Household%3F",
    );
    expect(new URL(url).searchParams.get("text")).toContain("Kitchen & Household?");
  });
});

describe("legalName", () => {
  it("is the bare brand name with no suffix", () => {
    expect(siteConfig.companySuffix).toBe("");
    expect(legalName()).toBe("SK AURUM");
  });
  it("appends the suffix only when set", () => {
    expect(legalName({ brandName: "SK AURUM", companySuffix: "Private Limited" })).toBe(
      "SK AURUM Private Limited",
    );
    expect(legalName({ brandName: "SK AURUM", companySuffix: "  " })).toBe("SK AURUM");
  });
});

describe("contact and navigation config", () => {
  it("builds tel and mailto links", () => {
    expect(telLink).toBe("tel:+919380658749");
    expect(mailtoLink).toBe("mailto:sumanthsumanth29060@gmail.com");
  });
  it("lists all eight pages in brief order with indexes 01 to 08", () => {
    expect(overlayNav.map((n) => n.index)).toEqual([
      "01",
      "02",
      "03",
      "04",
      "05",
      "06",
      "07",
      "08",
    ]);
    expect(overlayNav.map((n) => n.href)).toEqual([
      "/",
      "/about",
      "/products",
      "/vision-mission",
      "/founder",
      "/careers",
      "/contact",
      "/privacy-policy",
    ]);
  });
  it("has the four primary links", () => {
    expect(primaryNav.map((n) => n.label)).toEqual(["Home", "About", "Products", "Contact"]);
  });
  it("hides empty social links", () => {
    expect(socialLinks()).toEqual([]);
    expect(socialLinks({ instagram: "https://instagram.com/x", facebook: "" })).toEqual([
      { key: "instagram", label: "Instagram", href: "https://instagram.com/x" },
    ]);
  });
  it("has analytics off by default and a non-hard-coded site URL", () => {
    expect(siteConfig.analytics.enabled).toBe(false);
    expect(siteConfig.siteUrl).toMatch(/^https?:\/\//);
  });
});
