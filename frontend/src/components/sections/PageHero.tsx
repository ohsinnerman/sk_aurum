import type { ReactNode } from "react";
import { FadeIn } from "@/components/motion/FadeIn";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { cn } from "@/lib/utils";

interface PageHeroProps {
  eyebrow: string;
  /** The page's single <h1>. */
  title: ReactNode;
  lead?: ReactNode;
  tone?: "white" | "ivory";
  children?: ReactNode;
  className?: string;
}

/** Inner-page opening: eyebrow, oversized serif h1 with a masked word reveal, optional lead, then a short gold rule. */
export function PageHero({
  eyebrow,
  title,
  lead,
  tone = "white",
  children,
  className,
}: PageHeroProps) {
  return (
    <section
      className={cn(
        "pt-[calc(72px+clamp(3rem,7vw,6rem))] pb-[clamp(3rem,6vw,5rem)]",
        tone === "ivory" ? "surface-ivory" : "bg-paper-50",
        className,
      )}
    >
      <div className="container-site">
        <FadeIn trigger="load" as="p" className="eyebrow mb-6">
          {eyebrow}
        </FadeIn>
        <SplitTextReveal
          as="h1"
          trigger="load"
          tabIndex={-1}
          className="max-w-[18ch] font-display text-display-xl text-ink-900"
        >
          {title}
        </SplitTextReveal>
        {lead ? (
          <FadeIn
            trigger="load"
            delay={0.35}
            as="div"
            className="mt-8 max-w-[56ch] text-body-lg text-ink-500"
          >
            {lead}
          </FadeIn>
        ) : null}
        <span aria-hidden="true" className="mt-10 block h-px w-24 bg-gold-500" />
        {children}
      </div>
    </section>
  );
}
