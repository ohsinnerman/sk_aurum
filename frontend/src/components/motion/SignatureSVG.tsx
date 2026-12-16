"use client";

import { useRef } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { EASE, gsap } from "@/lib/motion/gsap";
import { cn } from "@/lib/utils";

interface SignatureSVGProps {
  /** The name to draw. Defaults to the founder. */
  name?: string;
  className?: string;
}

/**
 * Founder signature: the name in the display italic (no third font) traced as a stroke (stroke-dashoffset) and then
 * filled, with a hand-drawn flourish underneath. Static drawn state under reduced motion and without JS.
 */
export function SignatureSVG({ name = "Sumanth Kumar M", className }: SignatureSVGProps) {
  const ref = useRef<SVGSVGElement>(null);
  const reduced = useReducedMotion();

  useIsomorphicLayoutEffect(() => {
    const svg = ref.current;
    if (reduced || !svg) return;
    const ctx = gsap.context(() => {
      const text = svg.querySelector<SVGTextElement>("[data-sig-text]");
      const flourish = svg.querySelector<SVGPathElement>("[data-sig-flourish]");
      if (!text || !flourish) return;
      gsap.set(text, { strokeDasharray: 1800, strokeDashoffset: 1800, fillOpacity: 0 });
      gsap.set(flourish, { drawSVG: "0%" });
      const tl = gsap.timeline({
        scrollTrigger: { trigger: svg, start: "top 85%", once: true },
      });
      tl.to(text, { strokeDashoffset: 0, duration: 2.4, ease: EASE.inOut })
        .to(text, { fillOpacity: 1, duration: 0.8, ease: EASE.out }, "-=0.5")
        .to(flourish, { drawSVG: "100%", duration: 1.1, ease: EASE.inOut }, "-=1.2");
    }, svg);
    return () => ctx.revert();
  }, [reduced]);

  return (
    <svg
      ref={ref}
      role="img"
      aria-label={`Signature of ${name}`}
      viewBox="0 0 760 220"
      className={cn("h-auto w-full max-w-[34rem] overflow-visible", className)}
    >
      <title>{`Signature of ${name}`}</title>
      <text
        data-sig-text=""
        x="20"
        y="132"
        fontSize="104"
        fontStyle="italic"
        fontWeight={500}
        textLength="720"
        lengthAdjust="spacingAndGlyphs"
        style={{ fontFamily: "var(--font-display)" }}
        fill="var(--color-ink-900)"
        stroke="var(--color-ink-900)"
        strokeWidth="1.1"
        strokeLinejoin="round"
        transform="rotate(-3 380 110)"
      >
        {name}
      </text>
      <path
        data-sig-flourish=""
        d="M30 168 C 140 150, 250 188, 360 166 S 560 150, 640 172 C 668 179, 700 168, 726 150"
        fill="none"
        stroke="var(--color-gold-700)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
