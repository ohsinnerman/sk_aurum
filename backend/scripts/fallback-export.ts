// Writes frontend/src/content/fallback.json from the seed data (the single source of site copy).
// Shape (docs/API_CONTRACT.md): { content: { blocks, settings, publishedAt }, categories, openings }.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { careerOpenings, categories, contentBlocks, siteSettings } from "../prisma/seed-data.js";

export const FALLBACK_PATH = fileURLToPath(
  new URL("../../frontend/src/content/fallback.json", import.meta.url),
);

export interface FallbackFile {
  content: {
    blocks: Record<string, unknown>;
    settings: {
      brandName: "SK AURUM";
      companySuffix: string;
      phone: string;
      email: string;
      whatsappNumber: string;
      social: { instagram: string; facebook: string; youtube: string; linkedin: string; x: string };
      analyticsEnabled: boolean;
    };
    publishedAt: null;
  };
  categories: Array<{
    id: string;
    slug: string;
    name: string;
    description: string;
    iconKey: string;
    sortOrder: number;
    seoTitle: string | null;
    seoDescription: string | null;
    coverImage: null;
    items: never[];
    media: never[];
  }>;
  openings: never[];
}

/** Pure: the fallback document derived from the seed data, with a stable key order. */
export function buildFallback(): FallbackFile {
  return {
    content: {
      blocks: { ...contentBlocks },
      settings: {
        brandName: "SK AURUM",
        companySuffix: siteSettings.companySuffix,
        phone: siteSettings.phone,
        email: siteSettings.email,
        whatsappNumber: siteSettings.whatsappNumber,
        social: {
          instagram: siteSettings.socialInstagram,
          facebook: siteSettings.socialFacebook,
          youtube: siteSettings.socialYoutube,
          linkedin: siteSettings.socialLinkedin,
          x: siteSettings.socialX,
        },
        analyticsEnabled: siteSettings.analyticsEnabled,
      },
      publishedAt: null,
    },
    categories: categories.map((c) => ({
      id: `cat-${c.slug}`,
      slug: c.slug,
      name: c.name,
      description: c.description,
      iconKey: c.iconKey,
      sortOrder: c.sortOrder,
      seoTitle: c.seoTitle,
      seoDescription: c.seoDescription,
      coverImage: null,
      items: [],
      media: [],
    })),
    openings: [...careerOpenings],
  };
}

export const serializeFallback = (doc: FallbackFile): string => `${JSON.stringify(doc, null, 2)}\n`;

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync(FALLBACK_PATH, serializeFallback(buildFallback()));
  console.log(`Wrote ${FALLBACK_PATH}`);
}
