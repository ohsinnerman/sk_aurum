"use client";

import { useRef } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { EASE, gsap } from "@/lib/motion/gsap";

interface VisionMissionSplitProps {
  vision: string;
  mission: string;
}

const CLOSED_LEFT = "inset(0% 100% 0% 0%)";
const CLOSED_RIGHT = "inset(0% 0% 0% 100%)";
const OPEN = "inset(0% 0% 0% 0%)";

/**
 * H6. Two statements either side of a gold hairline. As the block enters, the gold line draws down the middle and the
 * vision and mission slide in from opposite sides behind clip-path masks. Always readable without JS and when reduced.
 */
export function VisionMissionSplit({ vision, mission }: VisionMissionSplitProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (reduced || !root) return;
    const ctx = gsap.context(() => {
      const line = root.querySelector("[data-vm-line]");
      const left = root.querySelector("[data-vm-left]");
      const right = root.querySelector("[data-vm-right]");
      if (!line || !left || !right) return;
      gsap.set(line, { scaleY: 0 });
      gsap.set(left, { clipPath: CLOSED_LEFT, x: -48 });
      gsap.set(right, { clipPath: CLOSED_RIGHT, x: 48 });
      const tl = gsap.timeline({
        scrollTrigger: { trigger: root, start: "top 72%", once: true },
        defaults: { ease: EASE.out },
      });
      tl.to(line, { scaleY: 1, duration: 1.4, ease: EASE.inOut })
        .to(left, { clipPath: OPEN, x: 0, duration: 1.1 }, 0.35)
        .to(right, { clipPath: OPEN, x: 0, duration: 1.1 }, 0.5)
        .set([left, right], { clearProps: "clipPath,transform" });
    }, root);
    return () => ctx.revert();
  }, [reduced]);

  return (
    <div ref={rootRef} className="relative grid gap-16 overflow-x-clip md:grid-cols-2 md:gap-0">
      <span
        aria-hidden="true"
        data-vm-line=""
        className="absolute inset-y-0 left-1/2 hidden w-px origin-top bg-gold-500 md:block"
      />
      <div data-vm-left="" className="md:pr-[clamp(2rem,6vw,6rem)]">
        <p className="eyebrow mb-6">Our vision</p>
        <p className="font-display text-display-lg text-ink-900">{vision}</p>
      </div>
      <div data-vm-right="" className="md:pl-[clamp(2rem,6vw,6rem)]">
        <p className="eyebrow mb-6">Our mission</p>
        <p className="font-display text-display-lg text-ink-900">{mission}</p>
      </div>
    </div>
  );
}
