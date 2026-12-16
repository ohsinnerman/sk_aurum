"use client";

import { useRef } from "react";
import { useFinePointer } from "@/hooks/useFinePointer";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { EASE, gsap } from "@/lib/motion/gsap";

const RING = 36;
const VIEW = 84;

/**
 * G3. Ink dot with a trailing gold-600 ring (fine pointer only; not rendered on touch or under reduced motion).
 *
 * Opt elements in with data attributes:
 * - `data-cursor="view"`: ring grows to 84px and shows "View" (product cards).
 * - `data-cursor="magnet"`: ring snaps to the element's bounds (buttons; MagneticButton sets it).
 * Over text inputs the custom cursor hides and the native one returns; over paragraph text the ring shrinks.
 */
export function CustomCursor() {
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const active = fine && !reduced;
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);

  useIsomorphicLayoutEffect(() => {
    const dot = dotRef.current;
    const ring = ringRef.current;
    const label = labelRef.current;
    const fill = fillRef.current;
    if (!active || !dot || !ring || !label || !fill) return;
    document.documentElement.classList.add("has-custom-cursor");

    const ctx = gsap.context(() => {
      gsap.set([dot, ring], { xPercent: -50, yPercent: -50, opacity: 0 });
      const dotX = gsap.quickTo(dot, "x", { duration: 0.08, ease: EASE.out });
      const dotY = gsap.quickTo(dot, "y", { duration: 0.08, ease: EASE.out });
      const ringX = gsap.quickTo(ring, "x", { duration: 0.45, ease: EASE.out });
      const ringY = gsap.quickTo(ring, "y", { duration: 0.45, ease: EASE.out });

      let magnetEl: HTMLElement | null = null;
      let visible = false;
      let moved = false;
      let last = { x: 0, y: 0 };

      const show = (on: boolean) => {
        if (visible === on) return;
        visible = on;
        gsap.to([dot, ring], { opacity: on ? 1 : 0, duration: 0.2, overwrite: "auto" });
      };

      const setRing = (w: number, h: number, labelOn: boolean, scale = 1) => {
        gsap.to(ring, {
          width: w,
          height: h,
          scale,
          duration: 0.35,
          ease: EASE.out,
          overwrite: "auto",
        });
        gsap.to(label, { opacity: labelOn ? 1 : 0, duration: 0.2 });
        gsap.to(fill, { opacity: labelOn ? 1 : 0, duration: 0.2 });
      };

      const follow = (x: number, y: number) => {
        dotX(x);
        dotY(y);
        if (magnetEl) {
          const r = magnetEl.getBoundingClientRect();
          ringX(r.left + r.width / 2);
          ringY(r.top + r.height / 2);
        } else {
          ringX(x);
          ringY(y);
        }
      };

      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return;
        moved = true;
        last = { x: e.clientX, y: e.clientY };
        follow(e.clientX, e.clientY);
        show(true);
      };

      const onOver = (e: PointerEvent) => {
        const t = e.target as Element | null;
        if (!t || !(t instanceof Element)) return;
        magnetEl = null;
        if (!moved) return; // the browser's virtual (0,0) pointer must not summon the cursor
        if (t.closest("input, textarea, select, [contenteditable='true']")) {
          show(false);
          return;
        }
        show(true);
        const zone = t.closest<HTMLElement>("[data-cursor]");
        const kind = zone?.dataset.cursor;
        if (kind === "view") {
          setRing(VIEW, VIEW, true);
          gsap.to(dot, { scale: 0, duration: 0.2 });
        } else if (kind === "magnet" && zone) {
          magnetEl = zone;
          const r = zone.getBoundingClientRect();
          setRing(r.width + 12, r.height + 12, false);
          gsap.to(dot, { scale: 0.6, duration: 0.2 });
          follow(last.x, last.y);
        } else if (t.closest("p, h1, h2, h3, h4, li, blockquote")) {
          setRing(RING, RING, false, 0.5);
          gsap.to(dot, { scale: 1, duration: 0.2 });
        } else {
          setRing(RING, RING, false);
          gsap.to(dot, { scale: 1, duration: 0.2 });
        }
      };

      const onLeave = () => show(false);

      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerover", onOver, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      return () => {
        window.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerover", onOver);
        document.documentElement.removeEventListener("pointerleave", onLeave);
      };
    });

    return () => {
      ctx.revert();
      document.documentElement.classList.remove("has-custom-cursor");
    };
  }, [active]);

  if (!active) return null;

  return (
    <div aria-hidden="true" data-testid="custom-cursor">
      <div
        ref={ringRef}
        className="pointer-events-none fixed top-0 left-0 z-90 flex items-center justify-center rounded-full border border-gold-600"
        style={{ width: RING, height: RING }}
      >
        <span ref={fillRef} className="absolute inset-0 rounded-full bg-paper-50/90 opacity-0" />
        <span
          ref={labelRef}
          className="relative font-sans text-[0.6875rem] font-semibold tracking-eyebrow text-ink-900 uppercase opacity-0"
        >
          View
        </span>
      </div>
      <div
        ref={dotRef}
        className="pointer-events-none fixed top-0 left-0 z-90 size-2 rounded-full bg-ink-900"
      />
    </div>
  );
}
