import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { fallback } from "@/lib/api-client";
import type { CategorySummary } from "@/lib/types";
import { mockMatchMedia } from "@/test/match-media";
import { ProductGrid } from "./ProductGrid";

const categories: CategorySummary[] = fallback.categories.map((c) => ({
  id: c.id,
  slug: c.slug,
  name: c.name,
  description: c.description,
  iconKey: c.iconKey,
  sortOrder: c.sortOrder,
  seoTitle: c.seoTitle,
  seoDescription: c.seoDescription,
  coverImage: c.coverImage,
}));

beforeEach(() => {
  mockMatchMedia({ "prefers-reduced-motion": true });
  window.history.replaceState(null, "", "/products");
});

describe("ProductGrid filter", () => {
  it("shows all six categories with All pressed by default", () => {
    render(<ProductGrid categories={categories} />);
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(6);
    expect(screen.getByText("Showing 6 of 6 categories")).toBeInTheDocument();
  });

  it("filters to one category, syncs the URL and toggles back", async () => {
    const user = userEvent.setup();
    render(<ProductGrid categories={categories} />);
    const chip = screen.getByRole("button", { name: "Electronics" });
    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(window.location.search).toBe("?category=electronics");
    await waitFor(() => expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1));
    await user.click(chip);
    expect(window.location.search).toBe("");
    await waitFor(() => expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(6));
  });

  it("reads ?category= on load", async () => {
    window.history.replaceState(null, "", "/products?category=fashion-lifestyle");
    render(<ProductGrid categories={categories} />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Fashion & Lifestyle" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
  });

  it("chips are real links (work without JavaScript)", () => {
    render(<ProductGrid categories={categories} />);
    expect(screen.getByRole("button", { name: "Electronics" })).toHaveAttribute(
      "href",
      "/products?category=electronics",
    );
  });
});

describe("ProductGrid covers", () => {
  it("shows a category's cover photograph, and the placeholder plate for categories without one", () => {
    const cover = {
      id: "m1",
      url: "https://media.example.com/media/cover.webp",
      alt: "A laptop, phone and earbuds on a grey desk",
      width: 1600,
      height: 2000,
      blurDataUrl: null,
    };
    const withCover = categories.map((c) =>
      c.slug === "electronics" ? { ...c, coverImage: cover } : { ...c, coverImage: null },
    );
    render(<ProductGrid categories={withCover} />);
    const img = screen.getByRole("img", { name: cover.alt });
    expect(img.tagName).toBe("IMG");
    expect(img).toHaveAttribute("src", cover.url);
    expect(
      screen.queryByRole("img", { name: "Electronics: placeholder visual" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Fashion & Lifestyle: placeholder visual" }),
    ).toBeInTheDocument();
  });
});
