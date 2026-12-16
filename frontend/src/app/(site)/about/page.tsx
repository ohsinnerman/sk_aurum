import Link from "next/link";
import { ImageReveal } from "@/components/motion/ImageReveal";
import { ScrubbedParagraph } from "@/components/motion/ScrubbedParagraph";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/sections/Section";
import { ValueCardGrid } from "@/components/sections/ValueCardGrid";
import { JsonLd } from "@/components/seo/JsonLd";
import { CategoryPlate } from "@/components/ui/CategoryPlate";
import { getContent } from "@/lib/api-client";
import { blockString, blockStrings } from "@/lib/content";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";

export const revalidate = 60;

export const metadata = buildMetadata({
  title: "About Us",
  description:
    "SK AURUM is an emerging Indian consumer products brand founded by Sumanth Kumar M, bringing quality products together under one trusted brand.",
  path: "/about",
});

export default async function AboutPage() {
  const { blocks } = await getContent();
  const values = blockStrings(blocks, "whyChoose.items");

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "About Us", path: "/about" },
        ])}
      />
      <PageHero eyebrow="About us" title="A brand built on trust" />

      <Section aria-labelledby="story-heading">
        <h2 id="story-heading" className="sr-only">
          Our story
        </h2>
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-24">
          <ScrubbedParagraph className="font-display text-display-lg text-ink-900">
            {blockString(blocks, "about.body")}
          </ScrubbedParagraph>
          <ImageReveal from="center" className="mx-auto w-full max-w-md">
            <CategoryPlate slug="about-brand" name="SK AURUM brand" iconKey="fashion-lifestyle" />
          </ImageReveal>
        </div>
      </Section>

      <Section tone="ivory" aria-labelledby="values-heading">
        <p className="eyebrow mb-6">Why choose SK AURUM</p>
        <h2
          id="values-heading"
          className="mb-16 max-w-[20ch] font-display text-display-lg text-ink-900"
        >
          What you can expect from us
        </h2>
        <ValueCardGrid items={values} connector={false} />
      </Section>

      <Section aria-labelledby="more-heading">
        <h2 id="more-heading" className="sr-only">
          Learn more
        </h2>
        <ul className="grid gap-px border border-hairline bg-hairline md:grid-cols-2">
          {[
            { href: "/vision-mission", eyebrow: "Direction", title: "Vision & Mission" },
            { href: "/founder", eyebrow: "The person behind the brand", title: "Founder" },
          ].map((l) => (
            <li key={l.href} className="bg-paper-50">
              <Link
                href={l.href}
                className="group flex min-h-48 flex-col justify-between gap-10 p-8 transition-colors duration-hover hover:bg-paper-100 md:p-12"
              >
                <span className="eyebrow">{l.eyebrow}</span>
                <span className="font-display text-display-lg text-ink-900">
                  <span className="link-underline pb-1 group-hover:text-gold-700">{l.title}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
