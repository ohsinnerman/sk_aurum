"use client";

import { useRef, type CSSProperties, type ElementType, type ReactNode } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { usePreloaderGate } from "@/hooks/usePreloaderGate";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DURATION, EASE, gsap } from "@/lib/motion/gsap";
import { cn } from "@/lib/utils";

interface FadeInProps {
  children: ReactNode;
  as?: ElementType;
  /** "load" waits for the preloader; "scroll" fires when the element enters the viewport. */
  trigger?: "load" | "scroll";
  /** Seconds. */
  delay?: number;
  /** Start offset in px (rises into place). */
  y?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * Generic entrance: fade plus a short rise (transform and opacity only). The server markup is fully visible, so no-JS
 * readers and the LCP are unaffected; under reduced motion nothing is animated at all.
 */
export function FadeIn({
  children,
  as: Tag = "div",
  trigger = "scroll",
  delay = 0,
  y = 24,
  className,
  style,
}: FadeInProps) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const ready = usePreloaderGate(trigger);
  const Component = Tag as ElementType;

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (reduced || !el) return;
    const ctx = gsap.context(() => {
      gsap.set(el, { opacity: 0, y });
      if (!ready) return;
      gsap.to(el, {
        opacity: 1,
        y: 0,
        delay,
        duration: DURATION.entrance,
        ease: EASE.out,
        ...(trigger === "scroll"
          ? { scrollTrigger: { trigger: el, start: "top 90%", once: true } }
          : {}),
        onComplete: () => {
          gsap.set(el, { clearProps: "transform,opacity" });
        },
      });
    }, ref);
    return () => ctx.revert();
  }, [reduced, ready, trigger, delay, y]);

  return (
    <Component ref={ref} className={cn(className)} style={style}>
      {children}
    </Component>
  );
}
