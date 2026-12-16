import { Marquee } from "@/components/motion/Marquee";
import { ScrubbedParagraph } from "@/components/motion/ScrubbedParagraph";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { GoldButton } from "@/components/ui/GoldButton";
import { GoldGradientText } from "@/components/ui/GoldGradientText";
import { getContent } from "@/lib/api-client";

export const revalidate = 60;

const EMPHASIS = "Lifestyle";

/** Placeholder home page so the shell is visible. F2 replaces it with the full choreography. */
export default async function HomePage() {
  const { blocks } = await getContent();
  const eyebrow = String(blocks["home.hero.eyebrow"]);
  const headline = String(blocks["home.hero.headline"]);
  const tagline = String(blocks["home.hero.tagline"]);
  const marquee = (blocks["home.marquee"] as string[]) ?? [];
  const about = String(blocks["about.body"]);

  const [before = "", after = ""] = headline.split(EMPHASIS);
  const hasEmphasis = headline.includes(EMPHASIS);

  return (
    <>
      <section className="container-bleed flex min-h-svh flex-col justify-center pt-[72px]">
        <p className="eyebrow mb-6">{eyebrow}</p>
        <SplitTextReveal as="h1" trigger="load" className="max-w-[16ch] font-display text-hero">
          {hasEmphasis ? (
            <>
              {before}
              <GoldGradientText>{EMPHASIS}</GoldGradientText>
              {after}
            </>
          ) : (
            headline
          )}
        </SplitTextReveal>
        <p className="mt-8 max-w-xl text-body-lg text-paper-100">{tagline}</p>
        <div className="mt-10 flex flex-col gap-4 sm:flex-row">
          <GoldButton href="/products" arrow>
            Explore our products
          </GoldButton>
          <GoldButton href="/contact" variant="ghost">
            Contact us
          </GoldButton>
        </div>
      </section>

      <section aria-label="Brand values" className="border-y border-hairline py-10">
        <Marquee items={marquee} />
      </section>

      <section className="container-site section-pad">
        <ScrubbedParagraph className="max-w-4xl font-display text-display-lg">
          {about}
        </ScrubbedParagraph>
      </section>
    </>
  );
}
