"use client";

import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import { GoldButton } from "@/components/ui/GoldButton";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/** Calm success: an animated gold check (stroke draw, no confetti) and a button to send another. */
export function FormSuccess({
  title,
  message,
  againLabel,
  onAgain,
}: {
  title: string;
  message: string;
  againLabel: string;
  onAgain: () => void;
}) {
  const reduced = useReducedMotion();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  const draw = (delay: number) =>
    reduced
      ? { initial: false as const }
      : {
          initial: { pathLength: 0 },
          animate: { pathLength: 1 },
          transition: {
            duration: 0.9,
            delay,
            ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
          },
        };

  return (
    <div role="status" className="flex flex-col items-start gap-6 py-6">
      <svg viewBox="0 0 72 72" className="size-20" fill="none" aria-hidden="true">
        <motion.circle
          cx="36"
          cy="36"
          r="33"
          stroke="var(--color-gold-500)"
          strokeWidth="1.5"
          {...draw(0)}
        />
        <motion.path
          d="M22 37.5l10 10L51 26"
          stroke="var(--color-gold-700)"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          {...draw(0.5)}
        />
      </svg>
      <h3
        ref={headingRef}
        tabIndex={-1}
        className="font-display text-display-md text-ink-900 outline-none"
      >
        {title}
      </h3>
      <p className="max-w-[48ch] text-body-lg text-ink-500">{message}</p>
      <GoldButton variant="ghost" onClick={onAgain}>
        {againLabel}
      </GoldButton>
    </div>
  );
}

/**
 * The aria-live summary plus a visible banner for form-level problems (rate limited, network, server). The live region
 * is always in the DOM so changes are announced.
 */
export function FormStatus({ id, message }: { id: string; message: string }) {
  return (
    <div id={id} aria-live="polite" aria-atomic="true">
      {message ? (
        <p className="relative border border-hairline-strong bg-paper-50 py-3 pr-4 pl-5 text-sm text-ink-900">
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-gold-700" />
          {message}
        </p>
      ) : null}
    </div>
  );
}

/** "Name, Email and Message" for an announced summary. */
export function joinLabels(labels: string[]): string {
  if (labels.length <= 1) return labels.join("");
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}
