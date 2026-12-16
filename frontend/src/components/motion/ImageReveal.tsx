"use client";

import { useRef, type ReactNode } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";
import { DURATION, EASE, gsap, ScrollTrigger } from "@/lib/motion/gsap";

interface ImageRevealProps {
  children: ReactNode;
  /** Where the mask opens from. */
  from?: "center" | "bottom";
  /** Optional low-res placeholder shown behind the child while it loads (blur-up). */
  blurDataUrl?: string | null;
  className?: string;
}

const CLOSED = { center: "inset(50% 50% 50% 50%)", bottom: "inset(100% 0% 0% 0%)" } as const;
const OPEN = "inset(0% 0% 0% 0%)";

/**
 * Clip-path mask reveal on scroll for any child (an image or a CategoryPlate). The child is fully visible
 * without JS and under reduced motion. Pass `blurDataUrl` for a blurred backdrop that sits behind a loading image.
 */
export function ImageReveal({
  children,
  from = "center",
  blurDataUrl,
  className,
}: ImageRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    const inner = innerRef.current;
    if (reduced || !el || !inner) return;
    const ctx = gsap.context(() => {
      gsap.set(inner, { clipPath: CLOSED[from] });
      gsap.to(inner, {
        clipPath: OPEN,
        duration: DURATION.entrance * 1.4,
        ease: EASE.inOut,
        scrollTrigger: { trigger: el, start: "top 85%", once: true },
        onStart: () => {
          gsap.set(inner, { willChange: "clip-path" });
        },
        onComplete: () => {
          gsap.set(inner, { willChange: "auto", clearProps: "clipPath" });
        },
      });
      ScrollTrigger.refresh();
    }, ref);
    return () => ctx.revert();
  }, [reduced, from]);

  return (
    <div
      ref={ref}
      className={cn("relative overflow-hidden", className)}
      style={
        blurDataUrl
          ? {
              backgroundImage: `url("${blurDataUrl}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : undefined
      }
    >
      <div ref={innerRef}>{children}</div>
    </div>
  );
}
