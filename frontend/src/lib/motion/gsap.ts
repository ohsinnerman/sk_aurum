"use client";

import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * GSAP setup, client-only. Import `gsap` and `ScrollTrigger` from here, never from "gsap" directly,
 * so ScrollTrigger is registered exactly once.
 *
 * Component pattern (every GSAP component follows it):
 *
 *   useIsomorphicLayoutEffect(() => {
 *     if (reduced) return;
 *     const ctx = gsap.context(() => { ...tweens scoped to ref... }, ref);
 *     return () => ctx.revert();
 *   }, [reduced]);
 *
 * Animate transform, opacity and clip-path only. Add `will-change` inside the animation's onStart
 * and remove it in onComplete (see `withWillChange`).
 */

/** Easing names (the GSAP half of the single easing family; CSS half is --ease-out-expo). */
export const EASE = {
  out: "power3.out",
  inOut: "power3.inOut",
  linear: "none",
} as const;

/** Durations in seconds, matching the CSS duration tokens. */
export const DURATION = {
  hover: 0.25,
  entrance: 0.8,
  hero: 1.1,
} as const;

/** Stagger range allowed by DESIGN.md: 40 to 90 ms. */
export const STAGGER = { tight: 0.04, base: 0.06, loose: 0.09 } as const;

let registered = false;

export function registerGsap(): typeof gsap {
  if (!registered && typeof window !== "undefined") {
    gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);
    gsap.defaults({ ease: EASE.out });
    registered = true;
  }
  return gsap;
}

registerGsap();

/** Tween vars that set `will-change` only while the tween runs. */
export function withWillChange(
  targets: gsap.TweenTarget,
  props: string,
): Pick<gsap.TweenVars, "onStart" | "onComplete" | "onInterrupt"> {
  const on = () => {
    gsap.set(targets, { willChange: props });
  };
  const off = () => {
    gsap.set(targets, { willChange: "auto" });
  };
  return { onStart: on, onComplete: off, onInterrupt: off };
}

export { gsap, ScrollTrigger };
