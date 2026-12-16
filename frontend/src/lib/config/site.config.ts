/**
 * Single source of truth for brand facts, navigation and contact details.
 * Only facts from the client brief live here. Empty strings mean "not supplied yet" and are hidden in the UI.
 */

export interface NavItem {
  label: string;
  href: string;
}

export interface OverlayNavItem extends NavItem {
  /** Two-digit index shown in gold in the menu overlay ("01" to "08"). */
  index: string;
}

export const siteConfig = {
  brandName: "SK AURUM",
  /** Empty until the company is incorporated. Set to e.g. "Private Limited" to switch it on everywhere. */
  companySuffix: "",
  tagline: "Premium Quality. Affordable Prices.",
  secondaryLine: "One Brand. Endless Possibilities.",
  founder: "Sumanth Kumar M",
  phone: "+91 9380658749",
  phoneTel: "+919380658749",
  email: "sumanthsumanth29060@gmail.com",
  whatsappNumber: "919380658749",
  /** Social profile URLs. Empty string hides the link. */
  social: { instagram: "", facebook: "", youtube: "", linkedin: "", x: "" },
  /** Where Next resolves absolute URLs. Never a hard-coded production domain. */
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  /** Off by default. Turned on only with an explicit provider. */
  analytics: {
    provider: (process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER ?? "off") as
      "off" | "vercel" | "plausible",
    get enabled(): boolean {
      return this.provider !== "off";
    },
  },
  defaultWhatsAppText: "Hello SK AURUM, I would like to know more about your products.",
} as const;

/** "SK AURUM" or "SK AURUM Private Limited" once the suffix flag is set. */
export function legalName(
  config: { brandName: string; companySuffix: string } = siteConfig,
): string {
  const suffix = config.companySuffix.trim();
  return suffix ? `${config.brandName} ${suffix}` : config.brandName;
}

/** Build a wa.me deep link. `text` is URL-encoded and omitted when empty. */
export function whatsappLink(text?: string, number: string = siteConfig.whatsappNumber): string {
  const base = `https://wa.me/${number}`;
  const trimmed = text?.trim();
  return trimmed ? `${base}?text=${encodeURIComponent(trimmed)}` : base;
}

export const telLink = `tel:${siteConfig.phoneTel}`;
export const mailtoLink = `mailto:${siteConfig.email}`;

/** Primary header navigation (desktop). */
export const primaryNav: readonly NavItem[] = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Products", href: "/products" },
  { label: "Contact", href: "/contact" },
];

/** Full overlay / footer list: all eight pages in brief order. */
export const overlayNav: readonly OverlayNavItem[] = [
  { index: "01", label: "Home", href: "/" },
  { index: "02", label: "About Us", href: "/about" },
  { index: "03", label: "Our Products", href: "/products" },
  { index: "04", label: "Vision & Mission", href: "/vision-mission" },
  { index: "05", label: "Founder", href: "/founder" },
  { index: "06", label: "Careers", href: "/careers" },
  { index: "07", label: "Contact Us", href: "/contact" },
  { index: "08", label: "Privacy Policy", href: "/privacy-policy" },
];

export const socialLinks = (
  social: Record<string, string> = siteConfig.social,
): { key: string; label: string; href: string }[] => {
  const labels: Record<string, string> = {
    instagram: "Instagram",
    facebook: "Facebook",
    youtube: "YouTube",
    linkedin: "LinkedIn",
    x: "X",
  };
  return Object.entries(social)
    .filter(([, href]) => href.trim() !== "")
    .map(([key, href]) => ({ key, label: labels[key] ?? key, href }));
};

export const categorySlugs = [
  "home-appliances",
  "beauty-personal-care",
  "electronics",
  "groceries-daily-essentials",
  "kitchen-household",
  "fashion-lifestyle",
] as const;
