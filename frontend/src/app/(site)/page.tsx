import { HorizontalScrollGallery } from "@/components/motion/HorizontalScrollGallery";
import { Marquee } from "@/components/motion/Marquee";
import { ScrubbedParagraph } from "@/components/motion/ScrubbedParagraph";
import { Timeline } from "@/components/motion/Timeline";
import { ClosingCta } from "@/components/sections/ClosingCta";
import { HomeHero } from "@/components/sections/HomeHero";
import { Section } from "@/components/sections/Section";
import { ValueCardGrid } from "@/components/sections/ValueCardGrid";
import { VisionMissionSplit } from "@/components/sections/VisionMissionSplit";
import { FadeIn } from "@/components/motion/FadeIn";
import { GoldButton } from "@/components/ui/GoldButton";
import { getCategories, getContent } from "@/lib/api-client";
import { blockString, blockStrings, blockSteps } from "@/lib/content";
import { buildMetadata, DEFAULT_DESCRIPTION } from "@/lib/seo";
import { siteConfig } from "@/lib/config/site.config";

export const revalidate = 60;

export const metadata = buildMetadata({
  title: `${siteConfig.brandName} | ${siteConfig.tagline}`,
  description: DEFAULT_DESCRIPTION,
  path: "/",
});

export default async function HomePage() {
  const [{ blocks, settings }, categories] = await Promise.all([getContent(), getCategories()]);
  const steps = blockSteps(blocks);

  return (
    <>
      <HomeHero
        eyebrow={blockString(blocks, "home.hero.eyebrow")}
        headline={blockString(blocks, "home.hero.headline")}
        tagline={blockString(blocks, "home.hero.tagline")}
      />

      <section
        aria-label="Brand values"
        className="surface-ivory border-y border-hairline py-10 [--outline-fill:var(--color-paper-100)]"
      >
        <Marquee items={blockStrings(blocks, "home.marquee")} />
      </section>

      <Section aria-labelledby="about-heading">
        <p id="about-heading" className="eyebrow mb-8">
          About SK AURUM
        </p>
        <ScrubbedParagraph
          className="max-w-5xl font-display text-display-lg text-ink-900"
          after={
            <span className="mt-10 block">
              <GoldButton href="/about" variant="ghost" arrow>
                Our story
              </GoldButton>
            </span>
          }
        >
          {blockString(blocks, "about.body")}
        </ScrubbedParagraph>
      </Section>

      <HorizontalScrollGallery
        categories={categories}
        eyebrow="Our products"
        heading="Six categories, one trusted brand"
      />

      <Section tone="ivory" aria-labelledby="why-heading">
        <p className="eyebrow mb-6">Why choose SK AURUM</p>
        <h2
          id="why-heading"
          className="mb-16 max-w-[20ch] font-display text-display-lg text-ink-900"
        >
          What you can expect from us
        </h2>
        <ValueCardGrid items={blockStrings(blocks, "whyChoose.items")} />
      </Section>

      <Section aria-labelledby="vm-heading">
        <h2 id="vm-heading" className="sr-only">
          Vision and mission
        </h2>
        <VisionMissionSplit
          vision={blockString(blocks, "vision")}
          mission={blockString(blocks, "mission")}
        />
      </Section>

      {steps.length > 0 ? (
        <Section tone="ivory" aria-labelledby="aims-heading">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24">
            <div className="lg:sticky lg:top-32 lg:self-start">
              <p className="eyebrow mb-6">Where we are heading</p>
              <h2 id="aims-heading" className="font-display text-display-lg text-ink-900">
                Our aims
              </h2>
              <FadeIn className="mt-6 max-w-[44ch] text-body-lg text-ink-500">
                {blockString(blocks, "futurePlans.body")}
              </FadeIn>
            </div>
            <Timeline steps={steps} />
          </div>
        </Section>
      ) : null}

      <ClosingCta
        headline={blockString(blocks, "closing.headline", siteConfig.secondaryLine)}
        phone={settings.phone}
        whatsappNumber={settings.whatsappNumber}
      />
    </>
  );
}
