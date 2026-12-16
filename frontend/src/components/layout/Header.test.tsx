import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useUiStore } from "@/stores/ui";
import { Header, isActive } from "./Header";

let path = "/";
vi.mock("next/navigation", () => ({ usePathname: () => path }));

beforeEach(() => {
  path = "/";
  useUiStore.setState({ menuOpen: false });
});

describe("Header", () => {
  it("marks the current primary link with aria-current=page", () => {
    path = "/about";
    render(<Header />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(nav.querySelector('a[aria-current="page"]')).toHaveTextContent("About");
    expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it("treats nested product routes as the Products section", () => {
    path = "/products/electronics";
    render(<Header />);
    expect(screen.getByRole("link", { name: "Products" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("has Home, About, Products and Contact in the primary nav", () => {
    render(<Header />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(Array.from(nav.querySelectorAll("a")).map((a) => a.textContent)).toEqual([
      "Home",
      "About",
      "Products",
      "Contact",
    ]);
  });

  it("menu button toggles the overlay state and exposes aria-expanded", async () => {
    const user = userEvent.setup();
    render(<Header />);
    const btn = screen.getByRole("button", { name: /menu/i });
    expect(btn).toHaveAttribute("aria-expanded", "false");
    await user.click(btn);
    expect(useUiStore.getState().menuOpen).toBe(true);
    expect(btn).toHaveAttribute("aria-expanded", "true");
  });

  it("isActive matches home exactly", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/about", "/")).toBe(false);
    expect(isActive("/products/x", "/products")).toBe(true);
    expect(isActive("/productsx", "/products")).toBe(false);
  });
});
