import { Suspense } from "react";
import { ContactForm } from "@/components/forms/ContactForm";
import { PageHero } from "@/components/sections/PageHero";
import { Section } from "@/components/sections/Section";
import { JsonLd } from "@/components/seo/JsonLd";
import { ContactTiles } from "@/components/ui/ContactTiles";
import { getCategories, getContent } from "@/lib/api-client";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";

export const revalidate = 60;

export const metadata = buildMetadata({
  title: "Contact Us",
  description:
    "Contact SK AURUM by phone, email, WhatsApp or the enquiry form. Call +91 9380658749.",
  path: "/contact",
});

export default async function ContactPage() {
  const [{ settings }, categories] = await Promise.all([getContent(), getCategories()]);
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Contact Us", path: "/contact" },
        ])}
      />
      <PageHero
        eyebrow="Contact us"
        title="Let us talk"
        lead="Call, write, message us on WhatsApp or use the form below. Choose whichever suits you."
      />
      <Section tone="ivory" aria-label="Ways to reach us">
        <ContactTiles
          phone={settings.phone}
          email={settings.email}
          whatsappNumber={settings.whatsappNumber}
        />
      </Section>
      <Section aria-labelledby="enquiry-heading">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-24">
          <div>
            <p className="eyebrow mb-6">Enquiry form</p>
            <h2 id="enquiry-heading" className="font-display text-display-lg text-ink-900">
              Send an enquiry
            </h2>
            <p className="mt-6 max-w-[36ch] text-ink-500">
              Tell us what you are looking for. We will reply by email or phone.
            </p>
          </div>
          <div id="enquiry-form" className="scroll-mt-28">
            <Suspense fallback={null}>
              <ContactForm categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} />
            </Suspense>
          </div>
        </div>
      </Section>
    </>
  );
}
