"use client";

import { Fragment, useRef } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useLowPower } from "@/hooks/useLowPower";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { EASE, gsap, ScrollTrigger } from "@/lib/motion/gsap";
import { cn } from "@/lib/utils";

interface MarqueeProps {
  items: readonly string[];
  /** Seconds for one full loop at rest. */
  duration?: number;
  className?: string;
}

const COPIES = 3; // one real set + two aria-hidden copies; the loop shifts by exactly one set

function Words({ items, trailing = true }: { items: readonly string[]; trailing?: boolean }) {
  return (
    <>
      {items.map((item, i) => (
        <Fragment key={`${item}-${i}`}>
          <li
            className={cn(
              "px-6 font-display text-display-xl leading-none whitespace-nowrap md:px-10",
              i % 2 === 0 ? "text-ink-900" : "text-stroke-ink",
            )}
          >
            {item}
          </li>
          {trailing || i < items.length - 1 ? (
            <li aria-hidden="true" className="flex items-center select-none">
              <span className="block size-2 rotate-45 bg-gold-500" />
            </li>
          ) : null}
        </Fragment>
      ))}
    </>
  );
}

/**
 * H2. Infinite brand-word marquee: alternating ink-filled and ink-outlined type with gold diamond separators. Speed and direction
 * follow scroll velocity (disabled on low-power devices); pauses off-screen. Under reduced motion it is a static,
 * centred, wrapped list of the same words. Duplicated tracks are aria-hidden.
 */
export function Marquee({ items, duration = 40, className }: MarqueeProps) {
  const reduced = useReducedMotion();
  const lowPower = useLowPower();
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    if (reduced || !root || !track) return;
    const ctx = gsap.context(() => {
      const loop = gsap.to(track, {
        xPercent: -100 / COPIES,
        duration,
        ease: EASE.linear,
        repeat: -1,
      });
      loop.pause();

      const offscreen = ScrollTrigger.create({
        trigger: root,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => (self.isActive ? loop.play() : loop.pause()),
      });

      let target = 1;
      let current = 1;
      let tick: (() => void) | null = null;
      if (!lowPower) {
        ScrollTrigger.create({
          onUpdate: (self) => {
            const boost = Math.min(1 + Math.abs(self.getVelocity()) / 500, 6);
            target = (self.direction === 1 ? 1 : -1) * boost;
          },
        });
        tick = () => {
          target += (Math.sign(target) - target) * 0.04;
          current += (target - current) * 0.15;
          loop.timeScale(current);
        };
        gsap.ticker.add(tick);
      }

      return () => {
        if (tick) gsap.ticker.remove(tick);
        offscreen.kill();
      };
    }, rootRef);
    return () => ctx.revert();
  }, [reduced, lowPower, duration]);

  if (reduced) {
    return (
      <div className={cn("overflow-hidden", className)}>
        <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4">
          <Words items={items} trailing={false} />
        </ul>
      </div>
    );
  }

  return (
    <div ref={rootRef} className={cn("overflow-hidden", className)}>
      <div ref={trackRef} className="flex w-max">
        {Array.from({ length: COPIES }, (_, c) => (
          <ul key={c} aria-hidden={c > 0 ? true : undefined} className="flex shrink-0 items-center">
            <Words items={items} />
          </ul>
        ))}
      </div>
    </div>
  );
}
