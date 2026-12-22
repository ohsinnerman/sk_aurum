"use client";

import type { LucideIcon } from "lucide-react";
import { FadeIn } from "@/components/motion/FadeIn";
import { useDrawOnEnter } from "@/lib/motion/draw";
import { cn } from "@/lib/utils";

interface ValueCardProps {
  title: string;
  /** Zero-based; shown as 01 to 05 and used to stagger the entrance. */
  index: number;
  icon: LucideIcon;
  className?: string;
}

/**
 * H5. One of the five "Why choose" pillars: a stroke-drawn gold icon, the value in serif type and a short gold tick
 * that rises to the connecting line (see ValueCardGrid). No counters, no numbers beyond the index.
 */
export function ValueCard({ title, index, icon: Icon, className }: ValueCardProps) {
  const iconRef = useDrawOnEnter<HTMLSpanElement>({ delay: index * 0.08 + 0.2, duration: 1.3 });
  return (
    <FadeIn as="li" delay={index * 0.08} className={cn("relative list-none", className)}>
      <span
        aria-hidden="true"
        className="absolute -top-8 left-8 hidden h-8 w-px bg-gold-500 lg:block"
      />
      <article className="flex h-full flex-col gap-10 rounded-sm border border-paper-200 bg-paper-50 p-8">
        <div className="flex items-start justify-between">
          <span ref={iconRef} aria-hidden="true" className="block size-11">
            <Icon className="size-full text-gold-700" strokeWidth={1.25} />
          </span>
          <span className="eyebrow tabular">{String(index + 1).padStart(2, "0")}</span>
        </div>
        {/* Five cards share one row from lg up, so long words such as "transparency" need a smaller size there. */}
        <h3 className="font-display text-display-md text-ink-900 break-words lg:text-[clamp(1.25rem,1.9vw,1.75rem)]">
          {title}
        </h3>
      </article>
    </FadeIn>
  );
}
