"use client";

import { useRef, type ReactNode } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { gsap } from "@/lib/motion/gsap";
import { cn } from "@/lib/utils";

/**
 * A frame that clips its child, which drifts vertically against the scroll (scrubbed, linear). The child is
 * over-scaled slightly so edges never show. Static under reduced motion.
 */
export function ParallaxLayer({
  children,
  amount = 7,
  className,
}: {
  children: ReactNode;
  /** Travel in percent of the child's height, each way. */
  amount?: number;
  className?: string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useIsomorphicLayoutEffect(() => {
    const frame = frameRef.current;
    const layer = layerRef.current;
    if (reduced || !frame || !layer) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        layer,
        { yPercent: -amount },
        {
          yPercent: amount,
          ease: "none",
          scrollTrigger: { trigger: frame, start: "top bottom", end: "bottom top", scrub: true },
        },
      );
    }, frame);
    return () => ctx.revert();
  }, [reduced, amount]);

  return (
    <div ref={frameRef} className={cn("relative overflow-hidden", className)}>
      <div ref={layerRef} className={reduced ? "size-full" : "size-full scale-[1.16]"}>
        {children}
      </div>
    </div>
  );
}
