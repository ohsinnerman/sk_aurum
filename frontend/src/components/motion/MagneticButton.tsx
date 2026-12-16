"use client";

import { useRef, type ReactNode } from "react";
import { useFinePointer } from "@/hooks/useFinePointer";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";
import { EASE, gsap } from "@/lib/motion/gsap";

interface MagneticButtonProps {
  children: ReactNode;
  /** Pointer distance (px) from the centre at which the pull begins. */
  radius?: number;
  /** Fraction of the offset the element follows (0 to 1). */
  strength?: number;
  className?: string;
}

/**
 * G9. Wrap any button or link: it drifts toward the cursor inside `radius` and eases back on leave.
 * Fine pointers only; otherwise renders the child untouched. Also marks itself `data-cursor="magnet"`
 * so the custom cursor snaps to it.
 */
export function MagneticButton({
  children,
  radius = 120,
  strength = 0.35,
  className,
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const active = fine && !reduced;

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const ctx = gsap.context(() => {
      const qx = gsap.quickTo(el, "x", { duration: 0.5, ease: EASE.out });
      const qy = gsap.quickTo(el, "y", { duration: 0.5, ease: EASE.out });
      let engaged = false;
      const onMove = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const reach = Math.max(r.width, r.height) / 2 + radius;
        if (Math.hypot(dx, dy) < reach) {
          engaged = true;
          qx(dx * strength);
          qy(dy * strength);
        } else if (engaged) {
          engaged = false;
          qx(0);
          qy(0);
        }
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      return () => window.removeEventListener("pointermove", onMove);
    }, ref);
    return () => ctx.revert();
  }, [active, radius, strength]);

  return (
    <div
      ref={ref}
      data-cursor={active ? "magnet" : undefined}
      className={cn("inline-block", className)}
    >
      {children}
    </div>
  );
}
