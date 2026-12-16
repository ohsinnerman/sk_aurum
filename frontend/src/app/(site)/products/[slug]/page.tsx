import type { Metadata } from "next";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ParallaxLayer } from "@/components/motion/ParallaxLayer";
import { FadeIn } from "@/components/motion/FadeIn";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { CategoryBody } from "@/components/sections/CategoryBody";
import { Section } from "@/components/sections/Section";
import { JsonLd } from "@/components/seo/JsonLd";
import { CategoryPlate } from "@/components/ui/CategoryPlate";
import { getCategories, getCategory, getContent } from "@/lib/api-client";
import { categorySlugs } from "@/lib/config/site.config";
import { pad2 } from "@/lib/content";
import { breadcrumbJsonLd, buildMetadata } from "@/lib/seo";

export const revalidate = 60;
export const dynamicParams = true;

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const categories = await getCategories();
  const slugs = categories.length > 0 ? categories.map((c) => c.slug) : [...categorySlugs];
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category)
    return buildMetadata({
      title: "Category not found",
      description: "This category could not be found.",
      path: `/products/${slug}`,
      noindex: true,
    });
  return buildMetadata({
    title: category.seoTitle ?? category.name,
    description: category.seoDescription ?? category.description,
    path: `/products/${category.slug}`,
  });
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const [category, categories, { settings }] = await Promise.all([
    getCategory(slug),
    getCategories(),
    getContent(),
  ]);
  if (!category) notFound();

  const index = Math.max(
    0,
    categories.findIndex((c) => c.slug === category.slug),
  );
  const prev =
    categories.length > 1
      ? categories[(index - 1 + categories.length) % categories.length]
      : undefined;
  const next = categories.length > 1 ? categories[(index + 1) % categories.length] : undefined;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Our Products", path: "/products" },
          { name: category.name, path: `/products/${category.slug}` },
        ])}
      />

      <section className="bg-paper-50 pt-[calc(72px+clamp(2.5rem,6vw,5rem))] pb-[clamp(3rem,6vw,5rem)]">
        <div className="container-site grid items-end gap-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-center lg:gap-20">
          <div>
            <nav aria-label="Breadcrumb" className="mb-8 text-sm text-ink-500">
              <ol className="flex flex-wrap items-center gap-2">
                <li>
                  <Link href="/products" className="link-underline">
                    Our Products
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="text-ink-900">
                  {category.name}
                </li>
              </ol>
            </nav>
            <FadeIn trigger="load" as="p" className="eyebrow tabular mb-6">
              Category {pad2(index)}
            </FadeIn>
            <SplitTextReveal
              as="h1"
              trigger="load"
              tabIndex={-1}
              className="font-display text-display-xl text-ink-900"
            >
              {category.name}
            </SplitTextReveal>
            <FadeIn
              trigger="load"
              delay={0.4}
              as="p"
              className="mt-8 max-w-[48ch] text-body-lg text-ink-500"
            >
              {category.description}
            </FadeIn>
            <span aria-hidden="true" className="mt-10 block h-px w-24 bg-gold-500" />
          </div>
          <ParallaxLayer className="aspect-[4/3] w-full max-w-md justify-self-end rounded-sm border border-hairline lg:max-w-none">
            {category.coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- CMS media URLs are arbitrary hosts
              <img
                src={category.coverImage.url}
                alt={category.coverImage.alt}
                width={category.coverImage.width}
                height={category.coverImage.height}
                className="size-full object-cover"
              />
            ) : (
              <CategoryPlate
                slug={category.slug}
                name={category.name}
                iconKey={category.iconKey}
                className="aspect-auto size-full"
              />
            )}
          </ParallaxLayer>
        </div>
      </section>

      <Section tone="ivory" aria-label={`${category.name} gallery and enquiries`}>
        <CategoryBody
          category={category}
          phone={settings.phone}
          whatsappNumber={settings.whatsappNumber}
        />
      </Section>

      <Section aria-label="More categories">
        <ul className="grid gap-px border border-hairline bg-hairline sm:grid-cols-2">
          {prev ? (
            <li className="bg-paper-50">
              <Link
                href={`/products/${prev.slug}`}
                className="group flex min-h-32 items-center gap-4 p-6 transition-colors duration-hover hover:bg-paper-100 sm:p-8"
              >
                <ArrowLeft
                  aria-hidden="true"
                  className="size-6 text-gold-700 transition-transform duration-hover group-hover:-translate-x-1"
                  strokeWidth={1.5}
                />
                <span>
                  <span className="eyebrow block">Previous</span>
                  <span className="mt-1 block font-display text-display-md text-ink-900">
                    {prev.name}
                  </span>
                </span>
              </Link>
            </li>
          ) : null}
          {next ? (
            <li className="bg-paper-50">
              <Link
                href={`/products/${next.slug}`}
                className="group flex min-h-32 items-center justify-between gap-4 p-6 text-right transition-colors duration-hover hover:bg-paper-100 sm:p-8"
              >
                <span className="ml-auto">
                  <span className="eyebrow block">Next</span>
                  <span className="mt-1 block font-display text-display-md text-ink-900">
                    {next.name}
                  </span>
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-6 text-gold-700 transition-transform duration-hover group-hover:translate-x-1"
                  strokeWidth={1.5}
                />
              </Link>
            </li>
          ) : null}
        </ul>
      </Section>
    </>
  );
}
