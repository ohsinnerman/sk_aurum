import type { Metadata } from "next";
import { siteConfig } from "./config/site.config";

export interface PageSeo {
  title: string;
  description: string;
  /** Path beginning with "/". */
  path: string;
  noindex?: boolean;
}

export const DEFAULT_DESCRIPTION =
  "SK AURUM is an emerging Indian consumer products brand. Premium Quality. Affordable Prices.";

export function absoluteUrl(path = "/"): string {
  return `${siteConfig.siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Page metadata with canonical, Open Graph and Twitter cards. `metadataBase` is set in the root layout. */
export function buildMetadata({ title, description, path, noindex }: PageSeo): Metadata {
  const fullTitle = title.includes(siteConfig.brandName)
    ? title
    : `${title} | ${siteConfig.brandName}`;
  return {
    // `absolute` stops the root layout's "%s | SK AURUM" template from appending the brand a second time.
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: siteConfig.brandName,
      title: fullTitle,
      description,
      url: path,
    },
    twitter: { card: "summary_large_image", title: fullTitle, description },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
  };
}

export const rootMetadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: {
    default: `${siteConfig.brandName} | ${siteConfig.tagline}`,
    template: `%s | ${siteConfig.brandName}`,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: siteConfig.brandName,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: siteConfig.brandName,
    title: `${siteConfig.brandName} | ${siteConfig.tagline}`,
    description: DEFAULT_DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.brandName} | ${siteConfig.tagline}`,
    description: DEFAULT_DESCRIPTION,
  },
};

type JsonLdObject = Record<string, unknown>;

/** Organization: no address and no logo until the client supplies them. */
export function organizationJsonLd(): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.brandName,
    url: siteConfig.siteUrl,
    founder: { "@type": "Person", name: siteConfig.founder },
    telephone: siteConfig.phone,
    email: siteConfig.email,
  };
}

export function websiteJsonLd(): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteConfig.brandName,
    url: siteConfig.siteUrl,
    inLanguage: "en-IN",
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** Serialise JSON-LD safely for inline <script> (escapes "<"). */
export function serializeJsonLd(data: JsonLdObject): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
