"use client";

import dynamic from "next/dynamic";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { CategoryPlate } from "@/components/ui/CategoryPlate";
import type { LightboxSlide } from "@/components/ui/Lightbox";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { lightboxLayoutId } from "@/lib/lightbox";
import type { CategoryDetail } from "@/lib/types";
import { cn } from "@/lib/utils";

// Loaded the first time a thumbnail is opened.
const Lightbox = dynamic(() => import("@/components/ui/Lightbox").then((m) => m.Lightbox), {
  ssr: false,
});

/** Aspect ratios for the placeholder variations: an editorial mix of portrait, square and tall. */
const PLATE_ASPECTS = [
  "aspect-[4/5]",
  "aspect-square",
  "aspect-[3/4]",
  "aspect-[3/4]",
  "aspect-[4/5]",
  "aspect-square",
];

/**
 * The category gallery. With uploaded media it shows the photographs (alt text from the CMS). While there are none
 * (true today) it shows six generated plate variations, labelled as placeholder visuals for screen readers, with an
 * honest "coming soon" line and no invented items. Either way thumbnails open the Lightbox with a shared-element transition.
 */
export function ProductGallery({ category }: { category: CategoryDetail }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState<number | null>(null);
  const [everOpened, setEverOpened] = useState(false);
  const hasMedia = category.media.length > 0;

  const slides = useMemo<LightboxSlide[]>(() => {
    if (hasMedia) {
      return category.media.map((m) => ({
        id: m.id,
        label: m.alt,
        render: () => (
          // eslint-disable-next-line @next/next/no-img-element -- CMS media URLs are arbitrary hosts; the lightbox needs the intrinsic size
          <img
            src={m.url}
            alt={m.alt}
            width={m.width}
            height={m.height}
            className="h-auto max-h-[78svh] w-full object-contain"
          />
        ),
      }));
    }
    return PLATE_ASPECTS.map((aspect, i) => ({
      id: `${category.slug}-plate-${i}`,
      label: `${category.name}, placeholder visual ${i + 1}`,
      render: () => (
        <CategoryPlate
          slug={`${category.slug}-${i}`}
          iconKey={category.iconKey}
          name={`${category.name} view ${i + 1}`}
          className={aspect}
        />
      ),
    }));
  }, [category, hasMedia]);

  const open = (i: number) => {
    setEverOpened(true);
    setIndex(i);
  };

  return (
    <div>
      <ul className="grid grid-cols-2 items-start gap-3 md:grid-cols-3 md:gap-5">
        {slides.map((slide, i) => (
          <li key={slide.id} className={cn(!hasMedia && i % 3 === 1 && "md:mt-10")}>
            <button
              type="button"
              onClick={() => open(i)}
              aria-label={`Open image ${i + 1} of ${slides.length}: ${slide.label}`}
              data-cursor="view"
              className="group block w-full overflow-hidden rounded-sm border border-hairline transition-colors duration-hover ease-out-expo hover:border-gold-500"
            >
              {index === i ? (
                <div
                  className={cn(
                    "w-full bg-paper-100",
                    hasMedia ? "aspect-[4/5]" : PLATE_ASPECTS[i],
                  )}
                />
              ) : (
                <motion.div
                  layoutId={reduced ? undefined : lightboxLayoutId(slide.id)}
                  className="transition-transform duration-[600ms] ease-out-expo group-hover:scale-[1.02]"
                >
                  {hasMedia ? (
                    // eslint-disable-next-line @next/next/no-img-element -- see above
                    <img
                      src={category.media[i]?.url}
                      alt={category.media[i]?.alt ?? ""}
                      width={category.media[i]?.width}
                      height={category.media[i]?.height}
                      loading="lazy"
                      className="aspect-[4/5] w-full object-cover"
                    />
                  ) : (
                    slide.render()
                  )}
                </motion.div>
              )}
            </button>
          </li>
        ))}
      </ul>
      {hasMedia ? null : <p className="mt-8 text-ink-500">Product photographs coming soon.</p>}
      {everOpened ? (
        <Lightbox
          slides={slides}
          index={index}
          onIndexChange={setIndex}
          onClose={() => setIndex(null)}
          title={`${category.name} gallery`}
        />
      ) : null}
    </div>
  );
}
