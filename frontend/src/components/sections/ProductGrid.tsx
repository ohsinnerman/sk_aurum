"use client";

import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import { FadeIn } from "@/components/motion/FadeIn";
import { TiltCard } from "@/components/motion/TiltCard";
import { CategoryCover } from "@/components/ui/CategoryCover";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { pad2 } from "@/lib/content";
import type { CategorySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const chip =
  "inline-flex min-h-11 items-center rounded-full border px-5 py-2 font-sans text-button font-semibold tracking-button uppercase transition-colors duration-hover ease-out-expo";

function readFilter(categories: readonly CategorySummary[]): string | null {
  const slug = new URLSearchParams(window.location.search).get("category");
  return slug && categories.some((c) => c.slug === slug) ? slug : null;
}

/**
 * Filterable grid of the six categories. The chips are real links to `/products?category=slug` (so they work as
 * plain links without JavaScript, where all six cards simply remain on the page) that behave as toggle buttons
 * (`aria-pressed`) once JS runs: they filter in place with a FLIP layout animation and keep the URL in sync.
 */
export function ProductGrid({ categories }: { categories: readonly CategorySummary[] }) {
  const reduced = useReducedMotion();
  const [filter, setFilter] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setFilter(readFilter(categories));
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [categories]);

  const select = (slug: string | null) => {
    const next = slug === filter ? null : slug;
    setFilter(next);
    window.history.replaceState(
      null,
      "",
      next ? `${window.location.pathname}?category=${next}` : window.location.pathname,
    );
  };

  const onChip = (slug: string | null) => ({
    onClick: (e: MouseEvent) => {
      e.preventDefault();
      select(slug);
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === " ") {
        e.preventDefault();
        select(slug);
      }
    },
  });

  const visible = filter ? categories.filter((c) => c.slug === filter) : categories;

  return (
    <div>
      <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-3">
        <Link
          href="/products"
          role="button"
          aria-pressed={filter === null}
          {...onChip(null)}
          className={cn(
            chip,
            filter === null
              ? "border-ink-900 bg-gold-500 text-ink-900"
              : "border-ink-500 text-ink-900 hover:border-gold-700",
          )}
        >
          All
        </Link>
        {categories.map((c) => (
          <Link
            key={c.slug}
            href={`/products?category=${c.slug}`}
            role="button"
            aria-pressed={filter === c.slug}
            {...onChip(c.slug)}
            className={cn(
              chip,
              filter === c.slug
                ? "border-ink-900 bg-gold-500 text-ink-900"
                : "border-ink-500 text-ink-900 hover:border-gold-700",
            )}
          >
            {c.name}
          </Link>
        ))}
      </div>
      <p aria-live="polite" className="mt-6 text-sm text-ink-500">
        Showing {visible.length} of {categories.length} categories
      </p>

      <ul className="mt-10 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((c) => {
            const i = categories.indexOf(c);
            return (
              <motion.li
                key={c.slug}
                layout={!reduced}
                initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={{ duration: reduced ? 0.15 : 0.6, ease: EASE }}
                className={cn(!filter && "lg:[&:nth-child(3n+2)]:mt-16")}
              >
                <FadeIn delay={(i % 3) * 0.08}>
                  <TiltCard data-cursor="view">
                    <SpotlightCard className="group/card transition-transform duration-hover ease-out-expo hover:-translate-y-1">
                      <CategoryCover
                        slug={c.slug}
                        name={c.name}
                        iconKey={c.iconKey}
                        cover={c.coverImage}
                        className="aspect-[4/5]"
                      />
                      <div className="border-t border-hairline p-6">
                        <p className="eyebrow tabular mb-3">{pad2(i)}</p>
                        <h2 className="font-display text-display-md text-ink-900">{c.name}</h2>
                        <p className="mt-3 text-ink-500">{c.description}</p>
                        <Link
                          href={`/products/${c.slug}`}
                          className="mt-6 inline-flex min-h-11 items-center gap-3 text-button font-semibold tracking-button uppercase after:absolute after:inset-0 after:content-['']"
                        >
                          <span>
                            Explore<span className="sr-only"> {c.name}</span>
                          </span>
                          <ArrowRight
                            aria-hidden="true"
                            className="size-5 text-gold-700 transition-transform duration-hover ease-out-expo group-hover/card:translate-x-1.5"
                            strokeWidth={1.5}
                          />
                        </Link>
                      </div>
                    </SpotlightCard>
                  </TiltCard>
                </FadeIn>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}
