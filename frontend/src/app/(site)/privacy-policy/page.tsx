import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/sections/Section";
import { JsonLd } from "@/components/seo/JsonLd";
import { Markdown } from "@/components/ui/Markdown";
import { TableOfContents } from "@/components/ui/TableOfContents";
import { getContent } from "@/lib/api-client";
import { blockString, formatDate } from "@/lib/content";
import { extractHeadings, splitLeadingQuote } from "@/lib/markdown";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";

export const revalidate = 60;

export const metadata = buildMetadata({
  title: "Privacy Policy",
  description:
    "How SK AURUM handles the information you share with us through the contact and careers forms. Draft policy.",
  path: "/privacy-policy",
});

export default async function PrivacyPage() {
  const { blocks } = await getContent();
  const body = blockString(blocks, "privacy.body");
  const updatedAt = blockString(blocks, "privacy.updatedAt");
  const { quote, rest } = splitLeadingQuote(body);
  const toc = extractHeadings(rest);

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Privacy Policy", path: "/privacy-policy" },
        ])}
      />
      <PageHero
        eyebrow="Legal"
        title="Privacy Policy"
        lead={updatedAt ? <>Last updated {formatDate(updatedAt)}</> : undefined}
      />
      <Section flush aria-label="Privacy policy">
        {quote ? (
          <p
            role="note"
            className="mb-14 max-w-[70ch] border border-hairline-strong border-l-[3px] border-l-gold-700 bg-paper-100 px-6 py-5 text-ink-900"
          >
            <strong className="font-semibold">Draft only. </strong>
            {quote.replace(/^Draft only\.\s*/i, "")}
          </p>
        ) : null}
        <div className="grid gap-12 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-20">
          <TableOfContents items={toc} />
          <Markdown source={rest} />
        </div>
      </Section>
    </>
  );
}
