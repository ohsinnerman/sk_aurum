import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { mockMatchMedia } from "@/test/match-media";
import { Lightbox, type LightboxSlide } from "./Lightbox";

const slides: LightboxSlide[] = [1, 2, 3].map((n) => ({
  id: `s${n}`,
  label: `Photo ${n}`,
  render: () => <div data-testid="slide">Slide {n}</div>,
}));

function Harness() {
  const [index, setIndex] = useState<number | null>(null);
  return (
    <>
      <button onClick={() => setIndex(1)}>open</button>
      <Lightbox
        slides={slides}
        index={index}
        onIndexChange={setIndex}
        onClose={() => setIndex(null)}
        title="Demo gallery"
      />
    </>
  );
}

beforeEach(() => mockMatchMedia({ "prefers-reduced-motion": true }));

describe("Lightbox", () => {
  it("opens as a labelled modal dialog with a counter and moves focus inside", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "open" }));
    const dialog = await screen.findByRole("dialog", { name: "Demo gallery" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("2 / 3")).toBeInTheDocument();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    expect(screen.getByText("Photo 2")).toBeInTheDocument();
  });

  it("navigates with the arrow keys and wraps", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "open" }));
    await screen.findByRole("dialog");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByText("3 / 3")).toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByText("1 / 3")).toBeInTheDocument();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByText("3 / 3")).toBeInTheDocument();
  });

  it("closes on Escape and returns focus to the opener", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "open" });
    await user.click(opener);
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await vi_waitGone();
    expect(opener).toHaveFocus();
  });

  it("traps Tab inside the dialog", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "open" }));
    const dialog = await screen.findByRole("dialog");
    for (let i = 0; i < 8; i++) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
  });
});

async function vi_waitGone() {
  await screen.findByRole("button", { name: "open" });
  await new Promise((r) => setTimeout(r, 400));
  expect(screen.queryByRole("dialog")).toBeNull();
}
