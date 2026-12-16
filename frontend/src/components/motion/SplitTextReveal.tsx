"use client";

import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DURATION, EASE, gsap } from "@/lib/motion/gsap";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui";
import { textOf, tokenize } from "./splitText";

interface SplitTextRevealProps {
  children: ReactNode;
  as?: "h1" | "h2" | "h3" | "p" | "span" | "div";
  /** "load" waits for the preloader to finish; "scroll" fires when the text enters the viewport. */
  trigger?: "load" | "scroll";
  /** Seconds. */
  delay?: number;
  /** Split into words (default) or characters. */
  by?: "word" | "char";
  className?: string;
  /** Pass -1 on a page <h1> so route changes can move focus to it. */
  tabIndex?: number;
  id?: string;
}

/** Longest we wait for the preloader before revealing anyway (never leave text hidden). */
const LOAD_TIMEOUT_MS = 4000;

/**
 * Masked slide-up text reveal (GSAP). Text is always real DOM text:
 * - an sr-only copy gives screen readers the full string; the visual split spans are aria-hidden;
 * - server markup is fully visible, so no-JS and reduced-motion readers see the heading at once.
 * Children may contain elements (e.g. <GoldGradientText>Lifestyle</GoldGradientText>); each element is animated as one unit.
 */
export function SplitTextReveal({
  children,
  as: Tag = "div",
  trigger = "scroll",
  delay = 0,
  by = "word",
  className,
  tabIndex,
  id,
}: SplitTextRevealProps) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const preloaderDone = useUiStore((s) => s.preloaderDone);
  const [forced, setForced] = useState(false);

  useEffect(() => {
    if (trigger !== "load" || preloaderDone) return;
    const id = window.setTimeout(() => setForced(true), LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, [trigger, preloaderDone]);

  const ready = trigger === "scroll" || preloaderDone || forced;
  const Component = Tag as ElementType;

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const units = el.querySelectorAll<HTMLElement>("[data-split]");
    const visual = el.querySelector<HTMLElement>("[data-split-visual]");
    const ctx = gsap.context(() => {
      if (reduced) {
        if (!visual) return;
        gsap.set(visual, { opacity: 0 });
        if (ready) gsap.to(visual, { opacity: 1, duration: 0.4, delay, ease: EASE.out });
        return;
      }
      gsap.set(units, { yPercent: 115 });
      if (!ready) return;
      gsap.to(units, {
        yPercent: 0,
        duration: trigger === "load" ? DURATION.hero : DURATION.entrance,
        ease: EASE.out,
        delay,
        stagger: by === "char" ? 0.03 : 0.07,
        ...(trigger === "scroll"
          ? { scrollTrigger: { trigger: el, start: "top 88%", once: true } }
          : {}),
        onStart: () => {
          gsap.set(units, { willChange: "transform" });
        },
        onComplete: () => {
          gsap.set(units, { willChange: "auto", clearProps: "transform,willChange" });
        },
      });
    }, ref);
    return () => ctx.revert();
  }, [reduced, ready, trigger, delay, by]);

  return (
    <Component ref={ref} className={cn(className)} tabIndex={tabIndex} id={id}>
      <span className="sr-only">{textOf(children)}</span>
      <span aria-hidden="true" data-split-visual="">
        {tokenize(children, by)}
      </span>
    </Component>
  );
}
