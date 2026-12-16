"use client";

import { useEffect, useState } from "react";
import { useSmoothScroll } from "@/components/motion/SmoothScrollProvider";
import { cn } from "@/lib/utils";

export interface TocItem {
  id: string;
  text: string;
}

/** Offset (px) that clears the fixed header when scrolling to a section. */
const HEADER_OFFSET = -96;

/**
 * Table of contents from the policy's `##` headings. Sticky beside the text on desktop, a plain list above it on
 * mobile. The active section is tracked with an IntersectionObserver and marked with `aria-current`; links scroll
 * through the smooth-scroll context and update the hash.
 */
export function TableOfContents({
  items,
  className,
}: {
  items: readonly TocItem[];
  className?: string;
}) {
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);
  const { scrollTo } = useSmoothScroll();

  useEffect(() => {
    const targets = items
      .map((i) => document.getElementById(i.id))
      .filter((el): el is HTMLElement => el !== null);
    if (targets.length === 0) return;
    const visible = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target.id);
          else visible.delete(e.target.id);
        }
        const first = targets.find((t) => visible.has(t.id));
        if (first) setActive(first.id);
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: 0 },
    );
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <nav aria-label="Table of contents" className={cn("lg:sticky lg:top-28", className)}>
      <p className="eyebrow mb-5">On this page</p>
      <ol className="space-y-1 border-l border-hairline-strong">
        {items.map((item, i) => {
          const current = item.id === active;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={current ? "location" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  scrollTo(`#${item.id}`, { offset: HEADER_OFFSET });
                  window.history.replaceState(null, "", `#${item.id}`);
                  setActive(item.id);
                }}
                className={cn(
                  "-ml-px flex min-h-11 items-center gap-3 border-l-2 py-1 pr-2 pl-4 text-sm transition-colors duration-hover",
                  current
                    ? "border-gold-700 font-semibold text-ink-900"
                    : "border-transparent text-ink-500 hover:text-ink-900",
                )}
              >
                <span className="tabular text-gold-800">{String(i + 1).padStart(2, "0")}</span>
                {item.text}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
