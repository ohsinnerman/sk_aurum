"use client";

import { useRef, type HTMLAttributes, type ReactNode } from "react";
import { useFinePointer } from "@/hooks/useFinePointer";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { clamp, cn } from "@/lib/utils";
import { EASE, gsap } from "@/lib/motion/gsap";

/** Hard cap from DESIGN.md. */
export const MAX_TILT_DEG = 6;

interface TiltCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  children: ReactNode;
  /** Degrees, clamped to 6. */
  maxTilt?: number;
}

/**
 * 3D tilt (max 6 degrees) with a moving soft specular sheen (light, never a dark shadow). Fine pointers only; resets on leave.
 * On touch or under reduced motion it is a plain wrapper.
 */
export function TiltCard({ children, className, maxTilt = MAX_TILT_DEG, ...rest }: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const active = fine && !reduced;
  const max = clamp(maxTilt, 0, MAX_TILT_DEG);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    const glow = glowRef.current;
    if (!active || !el || !glow) return;
    const ctx = gsap.context(() => {
      gsap.set(el, { transformPerspective: 900 });
      const rx = gsap.quickTo(el, "rotationX", { duration: 0.5, ease: EASE.out });
      const ry = gsap.quickTo(el, "rotationY", { duration: 0.5, ease: EASE.out });

      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width; // 0..1
        const py = (e.clientY - r.top) / r.height;
        ry((px - 0.5) * 2 * max);
        rx(-(py - 0.5) * 2 * max);
        glow.style.setProperty("--hx", `${px * 100}%`);
        glow.style.setProperty("--hy", `${py * 100}%`);
        glow.style.opacity = "1";
      };
      const enter = () => {
        gsap.set(el, { willChange: "transform" });
      };
      const leave = () => {
        rx(0);
        ry(0);
        glow.style.opacity = "0";
        gsap.set(el, { willChange: "auto", delay: 0.5 });
      };
      el.addEventListener("pointerenter", enter);
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      return () => {
        el.removeEventListener("pointerenter", enter);
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", leave);
      };
    }, ref);
    return () => ctx.revert();
  }, [active, max]);

  return (
    <div ref={ref} className={cn("relative [transform-style:preserve-3d]", className)} {...rest}>
      {children}
      {active ? (
        <div
          ref={glowRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-hover"
          style={{
            background:
              "radial-gradient(260px circle at var(--hx, 50%) var(--hy, 50%), color-mix(in oklab, var(--color-paper-50) 55%, transparent), color-mix(in oklab, var(--color-gold-300) 16%, transparent) 42%, transparent 70%)",
          }}
        />
      ) : null}
    </div>
  );
}
