import { FadeIn } from "@/components/motion/FadeIn";
import { SignatureSVG } from "@/components/motion/SignatureSVG";
import { Section } from "@/components/sections/Section";
import { JsonLd } from "@/components/seo/JsonLd";
import { FounderFrame } from "@/components/sections/FounderFrame";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { getContent } from "@/lib/api-client";
import { blockString } from "@/lib/content";
import { siteConfig } from "@/lib/config/site.config";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";

export const revalidate = 60;

export const metadata = buildMetadata({
  title: "Founder",
  description:
    "Meet Sumanth Kumar M, founder of SK AURUM, an emerging Indian consumer products brand focused on affordability, customer satisfaction and innovation.",
  path: "/founder",
});

export default async function FounderPage() {
  const { blocks } = await getContent();
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Founder", path: "/founder" },
        ])}
      />
      <section className="surface-ivory pt-[calc(72px+clamp(4rem,9vw,8rem))] pb-[clamp(4rem,8vw,7rem)]">
        <div className="container-site grid items-center gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24">
          <FounderFrame />
          <div>
            <FadeIn trigger="load" as="p" className="eyebrow mb-6">
              The founder
            </FadeIn>
            <SplitTextReveal
              as="h1"
              trigger="load"
              tabIndex={-1}
              className="font-display text-hero text-ink-900 italic"
            >
              {siteConfig.founder}
            </SplitTextReveal>
            <span aria-hidden="true" className="mt-10 block h-px w-24 bg-gold-500" />
          </div>
        </div>
      </section>

      <Section aria-label="About the founder">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24">
          <p className="eyebrow">In brief</p>
          <div>
            <FadeIn as="p" className="max-w-[48ch] font-display text-display-md text-ink-900">
              {blockString(blocks, "founder.bio")}
            </FadeIn>
            <div className="mt-14">
              <SignatureSVG />
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
