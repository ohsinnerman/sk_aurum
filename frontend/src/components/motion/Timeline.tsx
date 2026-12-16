"use client";

import { useRef } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { pad2 } from "@/lib/content";
import { gsap, ScrollTrigger } from "@/lib/motion/gsap";
import type { FuturePlanStep } from "@/lib/types";
import { cn } from "@/lib/utils";

interface TimelineProps {
  steps: readonly FuturePlanStep[];
  className?: string;
}

/**
 * H7. Our aims as a vertical timeline. A gold progress line is scrubbed by scroll; each node ignites (gold-500 fill,
 * gold-700 ring) as the line reaches it. The steps are aims ("We aim to ..."), never achievements. Under reduced
 * motion the line is complete and every node is lit, so the content reads the same.
 */
export function Timeline({ steps, className }: TimelineProps) {
  const rootRef = useRef<HTMLOListElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    const line = lineRef.current;
    if (reduced || !root || !line) return;
    const ctx = gsap.context(() => {
      gsap.set(line, { scaleY: 0 });
      gsap.to(line, {
        scaleY: 1,
        ease: "none",
        scrollTrigger: { trigger: root, start: "top 62%", end: "bottom 62%", scrub: true },
      });
      root.querySelectorAll<HTMLElement>("[data-node]").forEach((node) => {
        node.dataset.lit = "false";
        ScrollTrigger.create({
          trigger: node,
          start: "top 62%",
          onEnter: () => (node.dataset.lit = "true"),
          onLeaveBack: () => (node.dataset.lit = "false"),
        });
      });
    }, root);
    return () => ctx.revert();
  }, [reduced, steps.length]);

  return (
    <ol ref={rootRef} className={cn("relative", className)}>
      <span
        aria-hidden="true"
        className="absolute top-3 bottom-3 left-[11px] w-px bg-hairline-strong"
      >
        <span ref={lineRef} className="absolute inset-0 origin-top bg-gold-500" />
      </span>
      {steps.map((step, i) => (
        <li key={step.title} className="relative pb-14 pl-14 last:pb-0 md:pl-20">
          <span
            data-node=""
            data-lit={reduced ? "true" : "false"}
            aria-hidden="true"
            className="absolute top-2 left-0 block size-6 rounded-full border border-ink-500 bg-paper-50 ring-0 ring-gold-700 transition-[background-color,box-shadow,border-color] duration-[400ms] ease-out-expo data-[lit=true]:border-gold-700 data-[lit=true]:bg-gold-500 data-[lit=true]:ring-2"
          />
          <p className="eyebrow tabular">Aim {pad2(i)}</p>
          <h3 className="mt-3 font-display text-display-md text-ink-900">{step.title}</h3>
          <p className="mt-3 max-w-[48ch] text-body-lg text-ink-500">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}
