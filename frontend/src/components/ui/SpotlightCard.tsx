"use client";

import { useRef, type HTMLAttributes, type PointerEvent, type ReactNode } from "react";
import { useFinePointer } from "@/hooks/useFinePointer";
import { cn } from "@/lib/utils";

interface SpotlightCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  children: ReactNode;
}

/**
 * A card with a soft champagne glow that follows the cursor (CSS variables --x / --y) and a border that brightens.
 * The glow only exists for fine pointers; touch devices see a plain hairline card.
 */
export function SpotlightCard({ children, className, onPointerMove, ...rest }: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const fine = useFinePointer();

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(e);
    const el = ref.current;
    if (!el || !fine) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--x", `${e.clientX - r.left}px`);
    el.style.setProperty("--y", `${e.clientY - r.top}px`);
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      className={cn(
        "group/spot relative overflow-hidden rounded-sm border border-hairline bg-paper-50 transition-colors duration-hover ease-out-expo hover:border-gold-500",
        className,
      )}
      {...rest}
    >
      {fine ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-hover ease-out-expo group-hover/spot:opacity-100"
          style={{
            background:
              "radial-gradient(360px circle at var(--x, 50%) var(--y, 50%), color-mix(in oklab, var(--color-gold-300) 38%, transparent), transparent 70%)",
          }}
        />
      ) : null}
      <div className="relative">{children}</div>
    </div>
  );
}
