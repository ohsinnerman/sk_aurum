import { FadeIn } from "@/components/motion/FadeIn";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { Timeline } from "@/components/motion/Timeline";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/sections/Section";
import { JsonLd } from "@/components/seo/JsonLd";
import { GoldButton } from "@/components/ui/GoldButton";
import { getContent } from "@/lib/api-client";
import { blockSteps, blockString } from "@/lib/content";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";

export const revalidate = 60;

export const metadata = buildMetadata({
  title: "Vision & Mission",
  description:
    "The SK AURUM vision and mission, and the aims we are working towards: to be one of India's most trusted consumer product brands.",
  path: "/vision-mission",
});

function Statement({ id, eyebrow, text }: { id: string; eyebrow: string; text: string }) {
  return (
    <div>
      <span aria-hidden="true" className="mb-10 block h-px w-full max-w-24 bg-gold-500" />
      <p className="eyebrow mb-6">{eyebrow}</p>
      <SplitTextReveal
        as="h2"
        by="char"
        id={id}
        className="font-display text-display-xl text-ink-900"
      >
        {text}
      </SplitTextReveal>
    </div>
  );
}

export default async function VisionMissionPage() {
  const { blocks } = await getContent();
  const steps = blockSteps(blocks);
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Vision & Mission", path: "/vision-mission" },
        ])}
      />
      <PageHero eyebrow="Direction" title="Vision & Mission" />

      <Section flush aria-labelledby="vision-statement">
        <Statement
          id="vision-statement"
          eyebrow="Our vision"
          text={blockString(blocks, "vision")}
        />
      </Section>

      <Section tone="ivory" aria-labelledby="mission-statement">
        <Statement
          id="mission-statement"
          eyebrow="Our mission"
          text={blockString(blocks, "mission")}
        />
      </Section>

      {steps.length > 0 ? (
        <Section aria-labelledby="aims-heading">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24">
            <div className="lg:sticky lg:top-32 lg:self-start">
              <p className="eyebrow mb-6">Where we are heading</p>
              <h2 id="aims-heading" className="font-display text-display-lg text-ink-900">
                Our aims
              </h2>
              <FadeIn className="mt-6 max-w-[44ch] text-body-lg text-ink-500">
                {blockString(blocks, "futurePlans.body")}
              </FadeIn>
              <div className="mt-10">
                <GoldButton href="/contact" variant="ghost" arrow>
                  Get in touch
                </GoldButton>
              </div>
            </div>
            <Timeline steps={steps} />
          </div>
        </Section>
      ) : null}
    </>
  );
}
