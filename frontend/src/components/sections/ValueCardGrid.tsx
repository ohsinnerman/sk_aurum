"use client";

import { useRef } from "react";
import { ValueCard } from "@/components/ui/ValueCard";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { EASE, gsap } from "@/lib/motion/gsap";
import { valueIcon } from "@/lib/value-icons";
import { cn } from "@/lib/utils";

/**
 * The five "pillars": ValueCards in a row with a gold line that grows across the top (desktop) as the group
 * enters. No counters. The line is static and complete under reduced motion and without JS.
 */
export function ValueCardGrid({
  items,
  className,
  connector = true,
}: {
  items: readonly string[];
  className?: string;
  /** Draw the connecting line and ticks (the ivory home section). */
  connector?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    const line = lineRef.current;
    if (reduced || !el || !line) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        line,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 1.6,
          ease: EASE.inOut,
          scrollTrigger: { trigger: el, start: "top 80%", once: true },
        },
      );
    }, el);
    return () => ctx.revert();
  }, [reduced]);

  return (
    <div ref={ref} className={cn("relative", connector && "lg:pt-8", className)}>
      {connector ? (
        <span
          aria-hidden="true"
          className="absolute top-0 right-0 left-0 hidden h-px bg-hairline-strong lg:block"
        >
          <span ref={lineRef} className="absolute inset-0 origin-left bg-gold-500" />
        </span>
      ) : null}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {items.map((title, i) => (
          <ValueCard
            key={title}
            title={title}
            index={i}
            icon={valueIcon(i)}
            className={cn(
              !connector && "[&>span:first-child]:hidden",
              i === items.length - 1 && items.length % 2 === 1 && "sm:col-span-2 lg:col-span-1",
            )}
          />
        ))}
      </ul>
    </div>
  );
}
