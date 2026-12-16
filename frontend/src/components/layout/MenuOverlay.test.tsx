import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockMatchMedia } from "@/test/match-media";
import { useUiStore } from "@/stores/ui";
import { MenuOverlay } from "./MenuOverlay";

vi.mock("next/navigation", () => ({ usePathname: () => "/about" }));

beforeEach(() => {
  mockMatchMedia({ "prefers-reduced-motion": true });
});
afterEach(() => {
  useUiStore.setState({ menuOpen: false });
  document.documentElement.style.overflow = "";
});

function setup() {
  render(
    <>
      <button type="button">menu trigger</button>
      <MenuOverlay />
    </>,
  );
  const trigger = screen.getByRole("button", { name: "menu trigger" });
  trigger.focus();
  return trigger;
}

const open = () => act(() => useUiStore.getState().setMenuOpen(true));

describe("MenuOverlay", () => {
  it("renders nothing while closed", () => {
    setup();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens as a labelled modal dialog and moves focus in", async () => {
    setup();
    open();
    const dialog = await screen.findByRole("dialog", { name: "Site menu" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(within(dialog).getByRole("button", { name: /close/i })).toHaveFocus();
  });

  it("lists all eight pages in order with gold index numbers 01 to 08", async () => {
    setup();
    open();
    const nav = await screen.findByRole("navigation", { name: "Site" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      "01Home",
      "02About Us",
      "03Our Products",
      "04Vision & Mission",
      "05Founder",
      "06Careers",
      "07Contact Us",
      "08Privacy Policy",
    ]);
    expect(links[1]).toHaveAttribute("aria-current", "page");
  });

  it("offers call, WhatsApp and email actions", async () => {
    setup();
    open();
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("link", { name: /call/i })).toHaveAttribute(
      "href",
      "tel:+919380658749",
    );
    expect(
      within(dialog)
        .getByRole("link", { name: /whatsapp/i })
        .getAttribute("href"),
    ).toMatch(/^https:\/\/wa\.me\/919380658749\?text=/);
    expect(within(dialog).getByRole("link", { name: /email/i })).toHaveAttribute(
      "href",
      "mailto:sumanthsumanth29060@gmail.com",
    );
  });

  it("locks page scroll while open and unlocks on close", async () => {
    setup();
    open();
    await screen.findByRole("dialog");
    expect(document.documentElement.style.overflow).toBe("hidden");
    act(() => useUiStore.getState().setMenuOpen(false));
    expect(document.documentElement.style.overflow).toBe("");
  });

  it("traps Tab and Shift+Tab inside the dialog", async () => {
    const user = userEvent.setup();
    setup();
    open();
    const dialog = await screen.findByRole("dialog");
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>("a[href], button"));
    const first = focusable[0]!;
    const last = focusable[focusable.length - 1]!;
    last.focus();
    await user.tab();
    expect(first).toHaveFocus();
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    const trigger = setup();
    open();
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    expect(useUiStore.getState().menuOpen).toBe(false);
    expect(trigger).toHaveFocus();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
