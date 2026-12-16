import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TableOfContents } from "./TableOfContents";

const items = [
  { id: "who-we-are", text: "Who we are" },
  { id: "what-we-collect", text: "What we collect" },
];

describe("TableOfContents", () => {
  it("lists the headings as in-page links in order", () => {
    render(<TableOfContents items={items} />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["#who-we-are", "#what-we-collect"]);
    expect(screen.getByRole("navigation", { name: /table of contents/i })).toBeInTheDocument();
  });

  it("marks the first section current and updates when a link is chosen", async () => {
    const user = userEvent.setup();
    render(<TableOfContents items={items} />);
    expect(screen.getByRole("link", { name: /who we are/i })).toHaveAttribute(
      "aria-current",
      "location",
    );
    await user.click(screen.getByRole("link", { name: /what we collect/i }));
    expect(screen.getByRole("link", { name: /what we collect/i })).toHaveAttribute(
      "aria-current",
      "location",
    );
    expect(screen.getByRole("link", { name: /who we are/i })).not.toHaveAttribute("aria-current");
    expect(window.location.hash).toBe("#what-we-collect");
  });

  it("renders nothing without headings", () => {
    const { container } = render(<TableOfContents items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
