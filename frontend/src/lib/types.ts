/** Types mirroring docs/API_CONTRACT.md. Keep in sync; do not diverge without the advisor. */

export type IconKey =
  | "home-appliances"
  | "beauty-personal-care"
  | "electronics"
  | "groceries-daily-essentials"
  | "kitchen-household"
  | "fashion-lifestyle";

export interface Media {
  id: string;
  url: string;
  alt: string;
  width: number;
  height: number;
  blurDataUrl: string | null;
}

export interface CategorySummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  iconKey: IconKey;
  sortOrder: number;
  seoTitle: string | null;
  seoDescription: string | null;
  coverImage: Media | null;
}

export interface ProductItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  media: Media[];
}

export interface CategoryDetail extends CategorySummary {
  items: ProductItem[];
  media: Media[];
}

export interface SiteSettings {
  brandName: "SK AURUM";
  companySuffix: string;
  phone: string;
  email: string;
  whatsappNumber: string;
  social: { instagram: string; facebook: string; youtube: string; linkedin: string; x: string };
  analyticsEnabled: boolean;
}

export interface CareerOpening {
  id: string;
  title: string;
  location: string;
  type: string;
  description: string;
  createdAt: string;
}

export interface FuturePlanStep {
  title: string;
  body: string;
}

/** Known content block keys (see "Content block keys" in the contract). */
export interface ContentBlocks {
  "home.hero.eyebrow": string;
  "home.hero.headline": string;
  "home.hero.tagline": string;
  "home.marquee": string[];
  "about.body": string;
  vision: string;
  mission: string;
  "whyChoose.items": string[];
  "futurePlans.body": string;
  "futurePlans.steps": FuturePlanStep[];
  "closing.headline": string;
  "founder.bio": string;
  "careers.intro": string;
  "careers.emptyState": string;
  "privacy.body": string;
  "privacy.updatedAt": string;
}

export interface ContentData {
  blocks: Record<string, unknown>;
  settings: SiteSettings;
  publishedAt: string | null;
}

export interface FallbackContent {
  content: ContentData;
  categories: CategoryDetail[];
  openings: CareerOpening[];
}

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown; requestId: string };
}
