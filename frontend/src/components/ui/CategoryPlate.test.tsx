import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryPlate } from "./CategoryPlate";

describe("CategoryPlate", () => {
  it("is an accessible image with the category name", () => {
    render(<CategoryPlate slug="electronics" name="Electronics" />);
    expect(screen.getByRole("img", { name: /Electronics/ })).toBeInTheDocument();
  });
  it("is deterministic per slug and varies between slugs", () => {
    const style = (slug: string) => {
      const { container, unmount } = render(<CategoryPlate slug={slug} name={slug} />);
      const s = (container.firstChild as HTMLElement).getAttribute("style");
      unmount();
      return s;
    };
    expect(style("electronics")).toBe(style("electronics"));
    expect(style("electronics")).not.toBe(style("fashion-lifestyle"));
  });
});
