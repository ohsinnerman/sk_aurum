"use client";

import { useRef } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { DURATION, EASE, gsap } from "@/lib/motion/gsap";
import { siteConfig } from "@/lib/config/site.config";

/** H9. Oversized outlined (ink hairline) wordmark that fills the width and rises into view with a clip-path reveal. Visible when reduced. */
export function FooterWordmark() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (reduced || !el) return;
    const ctx = gsap.context(() => {
      gsap.set(el, { clipPath: "inset(100% 0% 0% 0%)", yPercent: 18 });
      gsap.to(el, {
        clipPath: "inset(0% 0% 0% 0%)",
        yPercent: 0,
        duration: DURATION.hero * 1.2,
        ease: EASE.out,
        scrollTrigger: { trigger: el, start: "top 98%", once: true },
        onComplete: () => {
          gsap.set(el, { clearProps: "clipPath,transform" });
        },
      });
    }, ref);
    return () => ctx.revert();
  }, [reduced]);

  return (
    <div ref={ref} aria-hidden="true" className="select-none">
      <p className="text-stroke-ink [--outline-fill:var(--color-paper-100)] text-center font-display text-[clamp(3rem,19.5vw,20rem)] leading-[0.85] font-medium tracking-[-0.02em] whitespace-nowrap">
        {siteConfig.brandName}
      </p>
    </div>
  );
}
