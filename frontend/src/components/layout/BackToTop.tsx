"use client";

import { ArrowUp } from "lucide-react";
import { useSmoothScroll } from "../motion/SmoothScrollProvider";

/** Smooth-scrolls to the top, then moves focus to <main> (the skip-link target) so keyboard users restart there. */
export function BackToTop() {
  const { scrollTo } = useSmoothScroll();
  return (
    <button
      type="button"
      onClick={() => {
        scrollTo(0);
        document.getElementById("main")?.focus({ preventScroll: true });
      }}
      className="group inline-flex min-h-11 items-center gap-3 font-sans text-button font-semibold tracking-button text-paper-100 uppercase transition-colors duration-hover hover:text-gold-400"
    >
      Back to top
      <ArrowUp
        aria-hidden="true"
        className="size-4 transition-transform duration-hover group-hover:-translate-y-0.5"
        strokeWidth={1.5}
      />
    </button>
  );
}
