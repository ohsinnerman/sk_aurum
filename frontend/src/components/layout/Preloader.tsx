"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { REDUCED_MOTION_QUERY } from "@/hooks/useReducedMotion";
import { EASE, gsap } from "@/lib/motion/gsap";
import { useUiStore } from "@/stores/ui";

export const PRELOADER_STORAGE_KEY = "skaurum:preloader-seen";
const LETTERS = Array.from("AURUM");
/** Matches the failsafe animation delay on `.preloader` in globals.css. */
const PRELOADER_FAILSAFE_MS = 3800;

/**
 * Inline script (rendered first in <body> by the root layout). It marks <html data-preload="1"> before first paint on a
 * first visit, so the overlay (hidden by CSS otherwise) covers the page with no flash. Without JS nothing is added
 * and the page is simply visible.
 */
export const PRELOAD_BOOT_SCRIPT = `try{if(!sessionStorage.getItem(${JSON.stringify(PRELOADER_STORAGE_KEY)})&&!matchMedia(${JSON.stringify(REDUCED_MOTION_QUERY)}).matches){document.documentElement.setAttribute("data-preload","1")}}catch(e){}`;

type Phase = "idle" | "playing" | "done";

/**
 * G2. Branded preloader: the SK ring draws in gold on white, AURUM rises letter by letter in ink, a gold hairline progress bar fills,
 * then two white and ivory panels split open like a curtain. Once per session, about 2.1s, skippable (button or Escape), skipped under reduced motion.
 *
 * It is a purely decorative layer over a page that is already rendered: page text (including the LCP heading) stays
 * in the DOM and is never removed or hidden from assistive tech. It sets `preloaderDone` in the UI store so the hero
 * reveal starts as the curtain opens.
 */
export function Preloader() {
  const [phase, setPhase] = useState<Phase>("idle");
  const rootRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const setPreloaderDone = useUiStore((s) => s.setPreloaderDone);

  const finish = useCallback(() => {
    tlRef.current?.kill();
    tlRef.current = null;
    document.documentElement.removeAttribute("data-preload");
    setPreloaderDone(true);
    setPhase("done");
  }, [setPreloaderDone]);

  // Decide once on mount (read the sources directly: hooks lag one render behind during hydration).
  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(PRELOADER_STORAGE_KEY) !== null;
    } catch {
      seen = false;
    }
    const reduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
    // The CSS failsafe in globals.css fades the overlay out 4s after load if the app has not taken over. If hydration
    // was slower than that, skip the intro rather than bring the overlay back over a page the visitor is already reading.
    const tooLate = window.performance.now() > PRELOADER_FAILSAFE_MS;
    // One-time client-only decision: sessionStorage and matchMedia cannot be read during SSR.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (reduced || seen || tooLate) {
      finish();
      return;
    }
    try {
      window.sessionStorage.setItem(PRELOADER_STORAGE_KEY, "1");
    } catch {
      /* private mode: plays every load, harmless */
    }
    setPhase("playing");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [finish]);

  // Timeline.
  useEffect(() => {
    if (phase !== "playing") return;
    const root = rootRef.current;
    if (!root) return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ onComplete: finish });
      tlRef.current = tl;
      tl.fromTo(
        "[data-ring]",
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 1.0, ease: EASE.inOut },
        0,
      )
        .fromTo("[data-sk]", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: EASE.out }, 0.45)
        .fromTo(
          "[data-letter]",
          { yPercent: 60, opacity: 0 },
          { yPercent: 0, opacity: 1, duration: 0.6, stagger: 0.07, ease: EASE.out },
          0.4,
        )
        .fromTo("[data-bar]", { scaleX: 0 }, { scaleX: 1, duration: 1.5, ease: EASE.linear }, 0)
        .to("[data-content]", { opacity: 0, duration: 0.3, ease: EASE.out }, 1.5)
        .to("[data-skip]", { opacity: 0, duration: 0.2 }, 1.5)
        .call(() => setPreloaderDone(true), [], 1.6)
        .to("[data-panel=left]", { xPercent: -100, duration: 0.6, ease: EASE.inOut }, 1.55)
        .to("[data-panel=right]", { xPercent: 100, duration: 0.6, ease: EASE.inOut }, 1.55);
    }, rootRef);
    return () => ctx.revert();
  }, [phase, finish, setPreloaderDone]);

  const skip = useCallback(() => {
    setPreloaderDone(true);
    tlRef.current?.kill();
    const root = rootRef.current;
    if (!root) return finish();
    gsap.to(root, { opacity: 0, duration: 0.25, ease: EASE.out, onComplete: finish });
  }, [finish, setPreloaderDone]);

  // Escape skips while playing.
  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, skip]);

  if (phase === "done") return null;

  return (
    <div
      ref={rootRef}
      data-testid="preloader"
      data-active={phase === "playing" ? "" : undefined}
      className="preloader fixed inset-0 z-100"
    >
      <div aria-hidden="true" className="absolute inset-0">
        <div data-panel="left" className="absolute inset-y-0 left-0 w-1/2 bg-paper-50" />
        <div data-panel="right" className="absolute inset-y-0 right-0 w-1/2 bg-paper-100" />
        <div
          data-content=""
          className="absolute inset-0 flex flex-col items-center justify-center gap-8"
        >
          <div className="relative size-32 md:size-40">
            <svg viewBox="0 0 100 100" className="size-full" fill="none">
              <circle
                data-ring=""
                cx="50"
                cy="50"
                r="44"
                stroke="var(--color-gold-500)"
                strokeWidth="2"
                pathLength={1}
                strokeDasharray="1"
                strokeDashoffset="0"
                transform="rotate(-90 50 50)"
              />
              <text
                data-sk=""
                x="50"
                y="61"
                textAnchor="middle"
                fill="var(--color-ink-900)"
                className="font-display"
                fontSize="34"
                fontWeight="500"
              >
                SK
              </text>
            </svg>
          </div>
          <div
            className="flex gap-[0.5em] font-display text-2xl text-ink-900 md:text-3xl"
            style={{ letterSpacing: "0.3em" }}
          >
            {LETTERS.map((l, i) => (
              <span key={i} className="inline-block overflow-hidden">
                <span data-letter="" className="inline-block">
                  {l}
                </span>
              </span>
            ))}
          </div>
          <div className="h-px w-48 overflow-hidden bg-hairline-strong">
            <div data-bar="" className="h-full origin-left bg-gold-500" />
          </div>
        </div>
      </div>
      <button
        type="button"
        data-skip=""
        onClick={skip}
        className="absolute right-4 bottom-4 inline-flex min-h-11 items-center rounded-sm border border-hairline-strong px-5 font-sans text-button font-semibold tracking-button text-ink-900 uppercase transition-colors duration-hover hover:border-gold-500 hover:text-gold-700 md:right-8 md:bottom-8"
      >
        Skip
      </button>
    </div>
  );
}
