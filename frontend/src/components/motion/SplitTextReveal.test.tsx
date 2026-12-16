import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { mockMatchMedia } from "@/test/match-media";
import { useUiStore } from "@/stores/ui";
import { GoldGradientText } from "../ui/GoldGradientText";
import { SplitTextReveal } from "./SplitTextReveal";
import { textOf, tokenize } from "./splitText";

beforeEach(() => {
  mockMatchMedia({ "prefers-reduced-motion": true });
  useUiStore.setState({ preloaderDone: true });
});

describe("SplitTextReveal", () => {
  it("exposes the full text as the accessible name, including an emphasised child", () => {
    render(
      <SplitTextReveal as="h1" trigger="load">
        Quality Products for Every <GoldGradientText>Lifestyle</GoldGradientText>
      </SplitTextReveal>,
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Quality Products for Every Lifestyle" }),
    ).toBeInTheDocument();
  });

  it("hides the visual split spans from assistive tech", () => {
    const { container } = render(<SplitTextReveal as="h2">Premium Quality</SplitTextReveal>);
    const visual = container.querySelector("[data-split-visual]");
    expect(visual).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelectorAll("[data-split]")).toHaveLength(2);
  });

  it("splits into characters when by=char", () => {
    const { container } = render(<SplitTextReveal by="char">Gold</SplitTextReveal>);
    expect(container.querySelectorAll("[data-split]")).toHaveLength(4);
  });

  it("keeps real text in the DOM (no JS needed to read it)", () => {
    const { container } = render(<SplitTextReveal as="p">Trust and Transparency</SplitTextReveal>);
    expect(container.textContent).toContain("Trust");
    expect(container.textContent).toContain("Transparency");
  });
});

describe("splitText helpers", () => {
  it("textOf flattens nested nodes", () => {
    expect(textOf(["a ", <b key="1">b</b>, " c"])).toBe("a b c");
  });
  it("tokenize keeps elements as a single unit", () => {
    const nodes = tokenize(["Every ", <em key="e">Lifestyle</em>], "word");
    // "Every", " ", unit(em)
    expect(nodes).toHaveLength(3);
  });
});
