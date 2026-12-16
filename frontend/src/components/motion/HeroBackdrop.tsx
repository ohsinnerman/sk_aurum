"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useFinePointer } from "@/hooks/useFinePointer";
import { useLowPower } from "@/hooks/useLowPower";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";

// Loaded only after first paint and only when it can run well: the canvas is never in the initial bundle.
const Canvas = dynamic(() => import("./HeroBackdropCanvas").then((m) => m.HeroBackdropCanvas), {
  ssr: false,
});

/** Warm champagne light on white. Rendered on the server and kept as the whole backdrop when the canvas is off. */
const FALLBACK_BACKGROUND = [
  "radial-gradient(52% 46% at 80% 26%, color-mix(in oklab, var(--color-gold-300) 55%, transparent), transparent 72%)",
  "radial-gradient(40% 40% at 12% 78%, color-mix(in oklab, var(--color-gold-300) 40%, transparent), transparent 70%)",
  "radial-gradient(30% 30% at 58% 92%, color-mix(in oklab, var(--color-gold-500) 14%, transparent), transparent 70%)",
].join(", ");

/**
 * H1 backdrop. Server renders the static CSS gradient; once the page has painted, and only when motion is allowed,
 * the device is not low power and the pointer is fine, the canvas light field is lazy-loaded over it.
 */
export function HeroBackdrop({ className }: { className?: string }) {
  const reduced = useReducedMotion();
  const lowPower = useLowPower();
  const fine = useFinePointer();
  const enabled = !reduced && !lowPower && fine;
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const idle = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let handle = 0;
    const arm = () => setArmed(true);
    const afterPaint = window.setTimeout(() => {
      if (idle.requestIdleCallback) handle = idle.requestIdleCallback(arm, { timeout: 1500 });
      else arm();
    }, 200);
    return () => {
      window.clearTimeout(afterPaint);
      if (handle && idle.cancelIdleCallback) idle.cancelIdleCallback(handle);
    };
  }, [enabled]);

  return (
    <div
      aria-hidden="true"
      data-hero-backdrop={armed && enabled ? "canvas" : "css"}
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div className="absolute inset-0" style={{ backgroundImage: FALLBACK_BACKGROUND }} />
      {armed && enabled ? <Canvas /> : null}
    </div>
  );
}
