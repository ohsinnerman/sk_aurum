"use client";

import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { CategoryPanel } from "@/components/ui/CategoryPanel";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { gsap } from "@/lib/motion/gsap";
import type { CategorySummary } from "@/lib/types";

interface HorizontalScrollGalleryProps {
  categories: readonly CategorySummary[];
  eyebrow: string;
  heading: ReactNode;
  className?: string;
}

const PIN_QUERY = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

/**
 * H4. At 1024px and wider with motion allowed, the section pins and the six panels slide horizontally, scrubbed
 * linearly to scroll, with a slow parallax on each plate.
 *
 * Below 1024px, or under reduced motion, it is a user-driven CSS scroll-snap carousel (chosen over a vertical stack
 * so six tall panels do not dominate a phone screen): swipe, drag or use the keyboard on the focusable region. It is
 * the same markup in both modes, so the links stay in DOM order and the page never overflows horizontally (the
 * carousel scrolls inside its own box).
 */
export function HorizontalScrollGallery({
  categories,
  eyebrow,
  heading,
  className,
}: HorizontalScrollGalleryProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLUListElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const wide = useMediaQuery("(min-width: 1024px)", false);
  const pinned = wide && !reduced;

  useIsomorphicLayoutEffect(() => {
    const section = sectionRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const bar = barRef.current;
    if (!section || !viewport || !track || !bar) return;
    const mm = gsap.matchMedia();
    mm.add(
      PIN_QUERY,
      () => {
        const distance = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
        const slide = gsap.to(track, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: section,
            pin: true,
            scrub: true,
            start: "top top",
            end: () => `+=${distance()}`,
            invalidateOnRefresh: true,
            anticipatePin: 1,
            onUpdate: (self) => {
              gsap.set(bar, { scaleX: self.progress });
            },
          },
        });
        const layers = gsap.utils.toArray<HTMLElement>("[data-scroll-parallax]", track);
        layers.forEach((layer) => {
          gsap.fromTo(
            layer,
            { xPercent: -5 },
            {
              xPercent: 5,
              ease: "none",
              scrollTrigger: {
                trigger: layer.closest("[data-panel]"),
                containerAnimation: slide,
                start: "left right",
                end: "right left",
                scrub: true,
              },
            },
          );
        });
      },
      section,
    );
    return () => mm.revert();
  }, [categories.length]);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="categories-heading"
      className={`relative bg-paper-50 py-[clamp(4rem,8vw,7rem)] lg:motion-safe:flex lg:motion-safe:h-svh lg:motion-safe:flex-col lg:motion-safe:overflow-hidden lg:motion-safe:py-0 ${className ?? ""}`}
    >
      <div className="container-bleed flex flex-wrap items-end justify-between gap-6 pb-8 lg:motion-safe:pt-28 lg:motion-safe:pb-6">
        <div>
          <p className="eyebrow mb-4">{eyebrow}</p>
          <h2 id="categories-heading" className="max-w-[18ch] font-display text-display-lg">
            {heading}
          </h2>
        </div>
        <Link
          href="/products"
          className="link-underline inline-flex min-h-11 items-center text-button font-semibold tracking-button uppercase"
        >
          View all products
        </Link>
      </div>

      {/* Scrollable region: only a tab stop while it is a carousel. */}
      <div
        ref={viewportRef}
        role="region"
        aria-label="Product categories"
        tabIndex={pinned ? -1 : 0}
        className="snap-x snap-mandatory overflow-x-auto overscroll-x-contain pb-6 [scrollbar-width:thin] lg:motion-safe:flex lg:motion-safe:flex-1 lg:motion-safe:items-center lg:motion-safe:overflow-hidden lg:motion-safe:pb-0"
      >
        <ul
          ref={trackRef}
          className="flex w-max gap-4 px-4 md:gap-6 md:px-6 lg:gap-8 lg:motion-safe:px-[max(1.5rem,calc((100vw-var(--container-bleed))/2+1.5rem))]"
        >
          {categories.map((category, i) => (
            <li
              key={category.slug}
              className="w-[86vw] shrink-0 snap-center sm:w-[72vw] lg:h-[min(60svh,620px)] lg:w-[min(64vw,1000px)] lg:min-h-[26rem]"
            >
              <CategoryPanel category={category} index={i} />
            </li>
          ))}
        </ul>
      </div>

      <div aria-hidden="true" className="container-bleed hidden pt-6 pb-10 lg:motion-safe:block">
        <span className="relative block h-px w-full bg-hairline-strong">
          <span ref={barRef} className="absolute inset-0 origin-left scale-x-0 bg-gold-500" />
        </span>
      </div>
    </section>
  );
}
