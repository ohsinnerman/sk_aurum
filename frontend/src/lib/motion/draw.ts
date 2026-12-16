"use client";

import { useRef, type RefObject } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { EASE, gsap } from "./gsap";

const SHAPES = "path, line, circle, rect, polyline, polygon, ellipse";

interface DrawOptions {
  /** ScrollTrigger start. */
  start?: string;
  duration?: number;
  stagger?: number;
  delay?: number;
}

/**
 * Stroke draw-on (GSAP DrawSVG) for every shape inside the ref'd element, once, when it enters the viewport.
 * Under reduced motion nothing runs and the icon is simply drawn. Returns the ref to attach.
 */
export function useDrawOnEnter<T extends Element>(options: DrawOptions = {}): RefObject<T | null> {
  const ref = useRef<T>(null);
  const reduced = useReducedMotion();
  const { start = "top 88%", duration = 1.2, stagger = 0.08, delay = 0 } = options;

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (reduced || !el) return;
    const ctx = gsap.context(() => {
      const shapes = el.querySelectorAll(SHAPES);
      if (shapes.length === 0) return;
      gsap.from(shapes, {
        drawSVG: "0%",
        duration,
        delay,
        stagger,
        ease: EASE.inOut,
        scrollTrigger: { trigger: el, start, once: true },
      });
    }, el);
    return () => ctx.revert();
  }, [reduced, start, duration, stagger, delay]);

  return ref;
}
