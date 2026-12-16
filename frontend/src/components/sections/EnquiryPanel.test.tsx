import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EnquiryPanel } from "./EnquiryPanel";

describe("EnquiryPanel", () => {
  it("prefills WhatsApp with the category and the chosen item", () => {
    const { rerender } = render(
      <EnquiryPanel variant="side" categoryName="Electronics" categorySlug="electronics" />,
    );
    const wa = screen.getByRole("link", { name: /enquire on whatsapp/i });
    expect(decodeURIComponent(wa.getAttribute("href") ?? "")).toBe(
      "https://wa.me/919380658749?text=Hello SK AURUM, I would like to know more about Electronics.",
    );
    rerender(
      <EnquiryPanel
        variant="side"
        categoryName="Electronics"
        categorySlug="electronics"
        itemName="Phone X"
      />,
    );
    expect(
      decodeURIComponent(
        screen.getByRole("link", { name: /enquire on whatsapp/i }).getAttribute("href") ?? "",
      ),
    ).toContain("Phone X");
  });

  it("links the call and the enquiry form with the category", () => {
    render(<EnquiryPanel variant="side" categoryName="Electronics" categorySlug="electronics" />);
    expect(screen.getByRole("link", { name: /call/i })).toHaveAttribute(
      "href",
      "tel:+919380658749",
    );
    expect(screen.getByRole("link", { name: /send an enquiry/i })).toHaveAttribute(
      "href",
      "/contact?category=electronics",
    );
  });
});
