import { render, screen } from "@testing-library/react";
import { Eye } from "lucide-react";
import { beforeEach, describe, expect, it } from "vitest";
import { ValueCardGrid } from "@/components/sections/ValueCardGrid";
import { ValueCard } from "@/components/ui/ValueCard";
import { fallback } from "@/lib/api-client";
import { mockMatchMedia } from "@/test/match-media";
import { HorizontalScrollGallery } from "./HorizontalScrollGallery";
import { SignatureSVG } from "./SignatureSVG";
import { Timeline } from "./Timeline";

const steps = [
  {
    title: "E-commerce platform",
    body: "We aim to establish a comprehensive e-commerce platform.",
  },
  { title: "Nationwide reach", body: "We aim to serve customers across India." },
];
const categories = fallback.categories;

describe("reduced motion renders complete content", () => {
  beforeEach(() => mockMatchMedia({ "prefers-reduced-motion": true }));

  it("Timeline shows every step with every node lit", () => {
    const { container } = render(<Timeline steps={steps} />);
    expect(screen.getByText("E-commerce platform")).toBeInTheDocument();
    expect(screen.getByText(/serve customers across India/)).toBeInTheDocument();
    const nodes = container.querySelectorAll("[data-node]");
    expect(nodes).toHaveLength(2);
    nodes.forEach((n) => expect(n).toHaveAttribute("data-lit", "true"));
  });

  it("ValueCard and ValueCardGrid render all five values", () => {
    render(<ValueCard title="Trust" index={0} icon={Eye} />);
    expect(screen.getByRole("heading", { name: "Trust" })).toBeInTheDocument();
    const items = fallback.content.blocks["whyChoose.items"] as string[];
    const { container } = render(<ValueCardGrid items={items} />);
    expect(container.querySelectorAll("h3")).toHaveLength(5);
  });

  it("HorizontalScrollGallery is a focusable carousel with all panel links in DOM order", () => {
    render(
      <HorizontalScrollGallery
        categories={categories}
        eyebrow="Our products"
        heading="Six categories"
      />,
    );
    const region = screen.getByRole("region", { name: "Product categories" });
    expect(region).toHaveAttribute("tabindex", "0");
    const hrefs = Array.from(region.querySelectorAll("a")).map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(categories.map((c) => `/products/${c.slug}`));
  });
});

describe("SignatureSVG", () => {
  it("has the accessible name", () => {
    mockMatchMedia({ "prefers-reduced-motion": true });
    render(<SignatureSVG />);
    expect(screen.getByRole("img", { name: "Signature of Sumanth Kumar M" })).toBeInTheDocument();
  });
});
