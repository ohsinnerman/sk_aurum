import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GoldButton } from "./GoldButton";

describe("GoldButton", () => {
  it("renders an internal link for href", () => {
    render(<GoldButton href="/products">Explore our products</GoldButton>);
    const link = screen.getByRole("link", { name: "Explore our products" });
    expect(link).toHaveAttribute("href", "/products");
    expect(link).not.toHaveAttribute("target");
  });

  it("opens external links safely", () => {
    render(<GoldButton href="https://wa.me/919380658749">WhatsApp</GoldButton>);
    const link = screen.getByRole("link", { name: "WhatsApp" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("does not add target to tel links", () => {
    render(<GoldButton href="tel:+919380658749">Call</GoldButton>);
    expect(screen.getByRole("link", { name: "Call" })).not.toHaveAttribute("target");
  });

  it("renders a button (type=button by default) without href and handles clicks", async () => {
    const onClick = vi.fn();
    render(<GoldButton onClick={onClick}>Send</GoldButton>);
    const btn = screen.getByRole("button", { name: "Send" });
    expect(btn).toHaveAttribute("type", "button");
    await userEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("supports submit type, ghost variant and a 44px minimum target", () => {
    render(
      <GoldButton type="submit" variant="ghost">
        Go
      </GoldButton>,
    );
    const btn = screen.getByRole("button", { name: "Go" });
    expect(btn).toHaveAttribute("type", "submit");
    expect(btn.className).toContain("min-h-11");
    expect(btn.className).toContain("border-hairline-strong");
  });
});
