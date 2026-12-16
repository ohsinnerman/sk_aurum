import { FadeIn } from "@/components/motion/FadeIn";
import { CareersSection } from "@/components/sections/CareersSection";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/sections/Section";
import { JsonLd } from "@/components/seo/JsonLd";
import { getContent, getOpenings } from "@/lib/api-client";
import { blockString } from "@/lib/content";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";

export const revalidate = 60;

export const metadata = buildMetadata({
  title: "Careers",
  description:
    "Join SK AURUM, an emerging Indian consumer products brand. Tell us about yourself and the kind of role you are interested in.",
  path: "/careers",
});

export default async function CareersPage() {
  const [{ blocks }, openings] = await Promise.all([getContent(), getOpenings()]);
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Careers", path: "/careers" },
        ])}
      />
      <PageHero
        tone="ivory"
        eyebrow="Careers"
        title="Build SK AURUM with us"
        lead={blockString(blocks, "careers.intro")}
      />
      <Section aria-label="Openings and interest form">
        <FadeIn>
          <CareersSection
            openings={openings}
            emptyState={blockString(
              blocks,
              "careers.emptyState",
              "Current openings will be announced here.",
            )}
          />
        </FadeIn>
      </Section>
    </>
  );
}
