import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { mockMatchMedia } from "@/test/match-media";
import { Footer } from "./Footer";

beforeEach(() => mockMatchMedia({ "prefers-reduced-motion": true }));

const emptySocial = { instagram: "", facebook: "", youtube: "", linkedin: "", x: "" };

describe("Footer", () => {
  it("hides socials when every URL is empty", () => {
    render(<Footer social={emptySocial} />);
    expect(screen.queryByRole("heading", { name: "Follow" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Instagram" })).not.toBeInTheDocument();
  });

  it("shows only the socials that have a URL", () => {
    render(
      <Footer social={{ ...emptySocial, instagram: "https://instagram.com/skaurum-example" }} />,
    );
    expect(screen.getByRole("link", { name: "Instagram" })).toHaveAttribute(
      "href",
      "https://instagram.com/skaurum-example",
    );
    expect(screen.queryByRole("link", { name: "Facebook" })).not.toBeInTheDocument();
  });

  it("uses legalName: no suffix by default, suffix when the flag is set", () => {
    const { rerender } = render(<Footer />);
    expect(screen.getByText(/All rights reserved/)).toHaveTextContent(
      /© \d{4} SK AURUM\. All rights reserved\./,
    );
    rerender(<Footer companySuffix="Private Limited" />);
    expect(screen.getByText(/All rights reserved/)).toHaveTextContent("SK AURUM Private Limited");
  });

  it("links all eight pages and the contact actions", () => {
    render(<Footer />);
    const pages = screen.getByRole("navigation", { name: "Footer pages" });
    expect(within(pages).getAllByRole("link")).toHaveLength(8);
    expect(screen.getByRole("link", { name: "+91 9380658749" })).toHaveAttribute(
      "href",
      "tel:+919380658749",
    );
    expect(screen.getByRole("link", { name: "sumanthsumanth29060@gmail.com" })).toHaveAttribute(
      "href",
      "mailto:sumanthsumanth29060@gmail.com",
    );
    expect(screen.getByRole("link", { name: "WhatsApp" }).getAttribute("href")).toContain(
      "wa.me/919380658749",
    );
  });

  it("links to the admin sign-in page without asking search engines to follow it", () => {
    render(<Footer />);
    const link = screen.getByRole("link", { name: "Admin sign-in" });
    expect(link).toHaveAttribute("href", "/admin/login");
    expect(link).toHaveAttribute("rel", "nofollow");
  });

  it("has a back-to-top button and an id for the floating button to clear", () => {
    const { container } = render(<Footer />);
    expect(screen.getByRole("button", { name: /back to top/i })).toBeInTheDocument();
    expect(container.querySelector("#site-footer")).toBeInTheDocument();
  });
});
