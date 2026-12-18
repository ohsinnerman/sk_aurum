"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { TiltCard } from "@/components/motion/TiltCard";
import { CategoryCover } from "@/components/ui/CategoryCover";
import { useFinePointer } from "@/hooks/useFinePointer";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { categoryIcons, hasCategoryIcon } from "@/lib/category-icons";
import { pad2 } from "@/lib/content";
import { useDrawOnEnter } from "@/lib/motion/draw";
import { EASE, gsap } from "@/lib/motion/gsap";
import type { CategorySummary } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CategoryPanelProps {
  category: CategorySummary;
  /** Zero-based position; rendered as 01 to 06. */
  index: number;
  className?: string;
}

/**
 * H4 panel. Oversized outlined index, serif name, one-line description, a stroke-drawn gold icon over a placeholder
 * plate, and a gold Explore arrow. The whole panel is one link (stretched). Fine pointers get a 6 degree tilt with a
 * specular sheen and a two-layer parallax inside the plate.
 */
export function CategoryPanel({ category, index, className }: CategoryPanelProps) {
  const { slug, name, description, iconKey, coverImage } = category;
  const Icon = hasCategoryIcon(iconKey) ? categoryIcons[iconKey] : categoryIcons["home-appliances"];
  const iconRef = useDrawOnEnter<HTMLSpanElement>({ start: "top 92%", duration: 1.4, delay: 0.1 });
  const rootRef = useRef<HTMLElement>(null);
  const plateLayerRef = useRef<HTMLDivElement>(null);
  const iconLayerRef = useRef<HTMLDivElement>(null);
  const fine = useFinePointer();
  const reduced = useReducedMotion();
  const active = fine && !reduced;

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    const plate = plateLayerRef.current;
    const icon = iconLayerRef.current;
    // The icon layer only exists over the placeholder plate; with a photo only the plate layer moves.
    if (!active || !root || !plate) return;
    const ctx = gsap.context(() => {
      const px = gsap.quickTo(plate, "x", { duration: 0.8, ease: EASE.out });
      const py = gsap.quickTo(plate, "y", { duration: 0.8, ease: EASE.out });
      const ix = icon ? gsap.quickTo(icon, "x", { duration: 0.8, ease: EASE.out }) : null;
      const iy = icon ? gsap.quickTo(icon, "y", { duration: 0.8, ease: EASE.out }) : null;
      const move = (e: PointerEvent) => {
        const r = root.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        px(-nx * 16);
        py(-ny * 16);
        ix?.(nx * 26);
        iy?.(ny * 26);
      };
      const leave = () => {
        px(0);
        py(0);
        ix?.(0);
        iy?.(0);
      };
      root.addEventListener("pointermove", move);
      root.addEventListener("pointerleave", leave);
      return () => {
        root.removeEventListener("pointermove", move);
        root.removeEventListener("pointerleave", leave);
      };
    }, root);
    return () => ctx.revert();
  }, [active, coverImage]);

  return (
    <TiltCard data-cursor="view" className={cn("h-full", className)}>
      <article
        ref={rootRef}
        data-panel=""
        className="group relative flex h-full flex-col overflow-hidden rounded-sm border border-hairline bg-paper-50 transition-colors duration-hover ease-out-expo hover:border-gold-500 focus-within:border-gold-500 sm:flex-row"
      >
        <div className="flex flex-1 flex-col justify-between gap-8 p-6 sm:p-8 lg:p-10">
          <span
            aria-hidden="true"
            className="tabular font-display text-[clamp(4.5rem,9vw,8.5rem)] leading-[0.85] text-stroke-ink [--outline-fill:var(--color-paper-50)]"
          >
            {pad2(index)}
          </span>
          <div>
            <h3 className="font-display text-display-lg text-ink-900">{name}</h3>
            <p className="mt-4 max-w-[34ch] text-ink-500">{description}</p>
            <Link
              href={`/products/${slug}`}
              className="mt-8 inline-flex min-h-11 items-center gap-3 font-sans text-button font-semibold tracking-button text-ink-900 uppercase after:absolute after:inset-0 after:content-['']"
            >
              <span className="link-underline pb-1 group-hover:text-gold-700">
                Explore<span className="sr-only"> {name}</span>
              </span>
              <ArrowRight
                aria-hidden="true"
                className="size-5 text-gold-700 transition-transform duration-hover ease-out-expo group-hover:translate-x-1.5"
                strokeWidth={1.5}
              />
            </Link>
          </div>
        </div>
        <div className="relative aspect-[16/10] overflow-hidden border-t border-hairline sm:aspect-auto sm:w-[44%] sm:border-t-0 sm:border-l">
          <div data-scroll-parallax="" className="absolute inset-y-0 -inset-x-[8%]">
            <div ref={plateLayerRef} className="absolute -inset-[6%]">
              <CategoryCover
                slug={slug}
                name={name}
                iconKey={iconKey}
                cover={coverImage}
                hideIcon
                className="aspect-auto size-full"
              />
            </div>
            {coverImage ? null : (
              <div
                ref={iconLayerRef}
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center"
              >
                <span ref={iconRef} className="block size-[34%] min-w-14">
                  <Icon className="size-full text-gold-700" strokeWidth={1.25} />
                </span>
              </div>
            )}
          </div>
        </div>
      </article>
    </TiltCard>
  );
}
