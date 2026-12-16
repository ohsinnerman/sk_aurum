import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockMatchMedia } from "@/test/match-media";
import { Marquee } from "./Marquee";

const items = ["PREMIUM QUALITY", "AFFORDABLE PRICES", "TRUST"];

describe("Marquee", () => {
  it("renders a single static list under reduced motion", () => {
    mockMatchMedia({ "prefers-reduced-motion": true });
    const { container } = render(<Marquee items={items} />);
    expect(container.querySelectorAll("ul")).toHaveLength(1);
    expect(container.querySelectorAll('li[aria-hidden="true"]')).toHaveLength(2); // separators between 3 items only
    expect(screen.getAllByText(/PREMIUM QUALITY|AFFORDABLE PRICES|TRUST/)).toHaveLength(3);
    // no trailing separator in the static row
    const lis = container.querySelectorAll("li");
    expect(lis[lis.length - 1]).toHaveTextContent("TRUST");
  });

  it("animated mode duplicates the track and hides the duplicates from assistive tech", () => {
    mockMatchMedia({});
    const { container } = render(<Marquee items={items} />);
    const lists = container.querySelectorAll("ul");
    expect(lists).toHaveLength(3);
    expect(lists[0]).not.toHaveAttribute("aria-hidden");
    expect(lists[1]).toHaveAttribute("aria-hidden", "true");
    expect(lists[2]).toHaveAttribute("aria-hidden", "true");
  });

  it("alternates filled and outlined type", () => {
    mockMatchMedia({ "prefers-reduced-motion": true });
    render(<Marquee items={items} />);
    expect(screen.getByText("PREMIUM QUALITY").className).toContain("text-paper-50");
    expect(screen.getByText("AFFORDABLE PRICES").className).toContain("text-stroke-gold");
  });
});
