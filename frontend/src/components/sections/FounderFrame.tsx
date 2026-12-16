"use client";

import { useRef } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { EASE, gsap } from "@/lib/motion/gsap";

const CORNERS = [
  { key: "tl", cls: "top-0 left-0", d: "M0 40 V0 H40" },
  { key: "tr", cls: "top-0 right-0", d: "M0 0 H40 V40" },
  { key: "br", cls: "right-0 bottom-0", d: "M40 0 V40 H0" },
  { key: "bl", cls: "bottom-0 left-0", d: "M40 40 H0 V0" },
] as const;

/**
 * Portrait frame with gold corner brackets that draw in. There is no photograph yet, so it says so honestly instead
 * of showing a stand-in image. Brackets are fully drawn without JS and under reduced motion.
 */
export function FounderFrame() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (reduced || !el) return;
    const ctx = gsap.context(() => {
      gsap.from(el.querySelectorAll("path"), {
        drawSVG: "0%",
        duration: 1.4,
        stagger: 0.18,
        ease: EASE.inOut,
        scrollTrigger: { trigger: el, start: "top 85%", once: true },
      });
    }, el);
    return () => ctx.revert();
  }, [reduced]);

  return (
    <div
      ref={ref}
      data-founder-frame=""
      className="relative mx-auto flex aspect-[4/5] w-full max-w-md items-center justify-center border border-hairline bg-paper-50 p-10"
    >
      {CORNERS.map((c) => (
        <svg
          key={c.key}
          aria-hidden="true"
          viewBox="-1 -1 42 42"
          className={`absolute size-[42px] -m-px ${c.cls}`}
          fill="none"
        >
          <path d={c.d} stroke="var(--color-gold-500)" strokeWidth="2" strokeLinecap="square" />
        </svg>
      ))}
      <p className="text-center font-display text-display-md text-ink-500 italic">
        Portrait to be added
      </p>
    </div>
  );
}
