import { describe, expect, it } from "vitest";
import { breadcrumbJsonLd, buildMetadata, organizationJsonLd, serializeJsonLd } from "./seo";

describe("seo", () => {
  it("builds metadata with canonical, og and twitter", () => {
    const m = buildMetadata({ title: "About Us", description: "About SK AURUM.", path: "/about" });
    expect(m.title).toEqual({ absolute: "About Us | SK AURUM" });
    expect(m.alternates?.canonical).toBe("/about");
    expect(m.openGraph?.url).toBe("/about");
    expect(m.twitter).toMatchObject({ card: "summary_large_image" });
  });
  it("organization JSON-LD has no address or logo", () => {
    const o = organizationJsonLd();
    expect(o).not.toHaveProperty("address");
    expect(o).not.toHaveProperty("logo");
    expect(o).toMatchObject({ name: "SK AURUM", telephone: "+91 9380658749" });
  });
  it("breadcrumb items are positioned and absolute", () => {
    const b = breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Products", path: "/products" },
    ]) as {
      itemListElement: { position: number; item: string }[];
    };
    expect(b.itemListElement.map((i) => i.position)).toEqual([1, 2]);
    expect(b.itemListElement[1]!.item).toMatch(/^https?:\/\/.+\/products$/);
  });
  it("escapes < in serialised JSON-LD", () => {
    expect(serializeJsonLd({ a: "</script>" })).not.toContain("</script>");
  });
});
