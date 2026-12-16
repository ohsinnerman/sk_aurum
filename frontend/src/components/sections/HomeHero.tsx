import { FadeIn } from "@/components/motion/FadeIn";
import { HeroBackdrop } from "@/components/motion/HeroBackdrop";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { GoldButton } from "@/components/ui/GoldButton";
import { GoldGradientText } from "@/components/ui/GoldGradientText";

interface HomeHeroProps {
  eyebrow: string;
  headline: string;
  tagline: string;
  /** The word set in the gold gradient. */
  emphasis?: string;
}

/**
 * H1. The headline is server-rendered real text (the LCP element) and visible from the first paint; the word mask
 * reveal starts right away on transform. "Lifestyle" is the one gradient word.
 */
export function HomeHero({ eyebrow, headline, tagline, emphasis = "Lifestyle" }: HomeHeroProps) {
  const at = headline.indexOf(emphasis);
  const before = at >= 0 ? headline.slice(0, at) : headline;
  const after = at >= 0 ? headline.slice(at + emphasis.length) : "";

  return (
    <section
      aria-label="Welcome"
      className="relative isolate flex min-h-svh flex-col justify-center overflow-hidden bg-paper-50"
    >
      <HeroBackdrop />
      <svg
        aria-hidden="true"
        viewBox="0 0 720 720"
        className="pointer-events-none absolute top-1/2 right-[-6%] hidden aspect-square w-[min(52vw,46rem)] -translate-y-1/2 lg:block"
        fill="none"
      >
        <circle cx="360" cy="360" r="150" stroke="var(--color-gold-500)" strokeOpacity="0.55" />
        <circle cx="360" cy="360" r="255" stroke="var(--color-ink-900)" strokeOpacity="0.12" />
        <g className="origin-center animate-[spin_120s_linear_infinite] motion-reduce:animate-none">
          <circle
            cx="360"
            cy="360"
            r="350"
            stroke="var(--color-gold-500)"
            strokeOpacity="0.45"
            strokeDasharray="2 10"
          />
          <circle cx="360" cy="10" r="5" fill="var(--color-gold-500)" />
        </g>
      </svg>
      <div className="container-bleed relative pt-[96px] pb-28">
        <FadeIn trigger="load" as="p" className="eyebrow mb-8">
          {eyebrow}
        </FadeIn>
        <SplitTextReveal
          as="h1"
          trigger="load"
          tabIndex={-1}
          className="max-w-[13ch] font-display text-hero text-ink-900"
        >
          {at >= 0 ? (
            <>
              {before}
              <GoldGradientText>{emphasis}</GoldGradientText>
              {after}
            </>
          ) : (
            headline
          )}
        </SplitTextReveal>
        <FadeIn
          trigger="load"
          delay={0.5}
          as="p"
          className="mt-10 max-w-xl text-body-lg text-ink-500"
        >
          {tagline}
        </FadeIn>
        <FadeIn trigger="load" delay={0.7} className="mt-10 flex flex-col gap-4 sm:flex-row">
          <MagneticButton>
            <GoldButton href="/products" arrow>
              Explore our products
            </GoldButton>
          </MagneticButton>
          <MagneticButton>
            <GoldButton href="/contact" variant="ghost">
              Contact us
            </GoldButton>
          </MagneticButton>
        </FadeIn>
      </div>
      <div
        aria-hidden="true"
        className="absolute bottom-6 left-1/2 h-16 w-px -translate-x-1/2 overflow-hidden bg-hairline-strong"
      >
        <span className="flex size-full animate-[scroll-cue_2.4s_var(--ease-out-expo)_infinite] items-center justify-center">
          <span className="block size-1.5 rounded-full bg-gold-500" />
        </span>
      </div>
    </section>
  );
}
