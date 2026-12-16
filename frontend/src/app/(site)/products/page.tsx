import { PageHero } from "@/components/sections/PageHero";
import { ProductGrid } from "@/components/sections/ProductGrid";
import { Section } from "@/components/sections/Section";
import { JsonLd } from "@/components/seo/JsonLd";
import { getCategories } from "@/lib/api-client";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";

export const revalidate = 60;

export const metadata = buildMetadata({
  title: "Our Products",
  description:
    "Explore the six SK AURUM product categories: home appliances, beauty and personal care, electronics, groceries, kitchen and household, and fashion and lifestyle.",
  path: "/products",
});

export default async function ProductsPage() {
  const categories = await getCategories();
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Our Products", path: "/products" },
        ])}
      />
      <PageHero
        eyebrow="Our products"
        title="Six categories, endless possibilities"
        lead="Choose a category to see what we offer and to enquire by phone, email or WhatsApp. This website is informational: it is not an online shop."
      />
      <Section flush aria-label="Product categories">
        <ProductGrid categories={categories} />
      </Section>
    </>
  );
}
