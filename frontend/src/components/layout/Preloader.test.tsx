import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { mockMatchMedia } from "@/test/match-media";
import { useUiStore } from "@/stores/ui";
import { Preloader, PRELOADER_STORAGE_KEY } from "./Preloader";

beforeEach(() => {
  useUiStore.setState({ preloaderDone: false });
  document.documentElement.setAttribute("data-preload", "1");
});

describe("Preloader", () => {
  it("is skipped entirely under reduced motion", async () => {
    mockMatchMedia({ "prefers-reduced-motion": true });
    render(<Preloader />);
    await waitFor(() => expect(screen.queryByTestId("preloader")).not.toBeInTheDocument());
    expect(useUiStore.getState().preloaderDone).toBe(true);
    expect(document.documentElement).not.toHaveAttribute("data-preload");
  });

  it("is skipped on a second visit in the same session", async () => {
    mockMatchMedia({});
    window.sessionStorage.setItem(PRELOADER_STORAGE_KEY, "1");
    render(<Preloader />);
    await waitFor(() => expect(screen.queryByTestId("preloader")).not.toBeInTheDocument());
    expect(useUiStore.getState().preloaderDone).toBe(true);
  });

  it("plays on a first visit, records the session flag, and the decorative layer is aria-hidden", async () => {
    mockMatchMedia({});
    render(<Preloader />);
    const root = await screen.findByTestId("preloader");
    expect(root).toHaveAttribute("data-active");
    expect(window.sessionStorage.getItem(PRELOADER_STORAGE_KEY)).toBe("1");
    expect(root.querySelector('[aria-hidden="true"]')).not.toBeNull();
    // The overlay carries no page text: only the decorative mark and the Skip control.
    expect(screen.getByRole("button", { name: "Skip" })).toBeInTheDocument();
    act(() => useUiStore.getState().setPreloaderDone(true));
    await userEventSkip();
  });

  it("Skip button removes the overlay and marks the preloader done", async () => {
    mockMatchMedia({});
    render(<Preloader />);
    await screen.findByTestId("preloader");
    await userEventSkip();
    await waitFor(() => expect(screen.queryByTestId("preloader")).not.toBeInTheDocument(), {
      timeout: 3000,
    });
    expect(useUiStore.getState().preloaderDone).toBe(true);
  });

  it("Escape skips", async () => {
    mockMatchMedia({});
    const user = userEvent.setup();
    render(<Preloader />);
    await screen.findByTestId("preloader");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("preloader")).not.toBeInTheDocument(), {
      timeout: 3000,
    });
  });
});

async function userEventSkip() {
  const user = userEvent.setup();
  const btn = screen.queryByRole("button", { name: "Skip" });
  if (btn) await user.click(btn);
}
