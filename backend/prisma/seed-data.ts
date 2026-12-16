// Seed data as plain objects so a contract test can compare it with frontend/src/content/fallback.json.
// Copy comes from SK_AURUM_CLAUDE_CODE_PROMPT.md section 2.3 and docs/API_CONTRACT.md. Nothing here is invented.

export const PRIVACY_DRAFT_NOTE =
  "Draft only. To be reviewed by a qualified lawyer, including alignment with India's Digital Personal Data Protection Act, 2023.";

export const PRIVACY_UPDATED_AT = "2026-12-16";

export const privacyBody = `> ${PRIVACY_DRAFT_NOTE}

## Who we are

SK AURUM is an emerging Indian consumer products brand founded by Sumanth Kumar M. This website is informational. You can contact us by phone, email, WhatsApp or the contact form. This policy explains what happens to the information you give us.

## What we collect

- **Contact form:** your name, email address, optional phone number, optional product category of interest, and your message.
- **Careers interest form:** your name, email address, the role you are interested in, your message and an optional link to your resume.
- **Technical data:** a one-way hash of your IP address (not the address itself) and your browser type, used to limit abuse and spam.
- **Analytics:** switched off unless you agree to it. If it is switched on, we only use it after you consent.

## Why we collect it

We use this information to read and answer your enquiry, to send you an acknowledgement if you ask for one, to consider your careers interest, and to protect the site from spam and misuse. We do not sell your information and we do not use it for advertising.

## How long we keep it

Enquiries are kept for 24 months and then deleted. Careers interests are kept only as long as needed to consider them. You can ask us to delete your information sooner.

## Who we share it with

Only with the service providers that help us run this site: our email provider (to deliver messages), our hosting and database providers (to store the data), and our image storage provider (for product photographs, which contain no personal data). They may process data only to provide those services.

## Your rights

You can ask us to tell you what we hold about you, to correct it, or to delete it. You can also withdraw any consent you gave, at any time.

## Contact us

To exercise your rights or ask a question about this policy, write to sumanthsumanth29060@gmail.com or call +91 9380658749.

## Changes to this policy

We will update this page when our practices change. The date of the latest update is shown below.

_Last updated: ${PRIVACY_UPDATED_AT}_
`;

export const contentBlocks: Record<string, unknown> = {
  "home.hero.eyebrow": "WELCOME TO SK AURUM",
  "home.hero.headline": "Quality Products for Every Lifestyle",
  "home.hero.tagline": "Premium Quality. Affordable Prices.",
  "home.marquee": ["PREMIUM QUALITY", "AFFORDABLE PRICES", "TRUST", "TRANSPARENCY", "INNOVATION"],
  "about.body":
    "SK AURUM is an emerging Indian consumer products brand founded by Sumanth Kumar M. We aim to bring a wide variety of quality products together under one trusted brand, with a focus on affordability, customer satisfaction and innovation.",
  vision: "To become one of India's most trusted and recognised consumer product brands.",
  mission:
    "To make quality products accessible and affordable to customers across India while building long-term customer relationships.",
  "whyChoose.items": [
    "Quality products",
    "Affordable pricing",
    "A wide range of product categories",
    "Customer-focused service",
    "A commitment to trust and transparency",
  ],
  "futurePlans.body":
    "We aim to establish a comprehensive e-commerce platform, expand our product range, create employment opportunities and serve customers across India.",
  "futurePlans.steps": [
    {
      title: "E-commerce platform",
      body: "We aim to establish a comprehensive e-commerce platform.",
    },
    {
      title: "Expanded product range",
      body: "We aim to expand our product range.",
    },
    {
      title: "Employment opportunities",
      body: "We aim to create employment opportunities.",
    },
    {
      title: "Nationwide reach",
      body: "We aim to serve customers across India.",
    },
  ],
  "closing.headline": "One Brand. Endless Possibilities.",
  "founder.bio":
    "Sumanth Kumar M founded SK AURUM, an emerging Indian consumer products brand. The aim is to bring a wide variety of quality products together under one trusted brand, with a focus on affordability, customer satisfaction and innovation.",
  "careers.intro":
    "SK AURUM is an emerging Indian consumer products brand. If you would like to be part of our journey, tell us about yourself and the kind of role you are interested in.",
  "careers.emptyState": "Current openings will be announced here.",
  "privacy.body": privacyBody,
  "privacy.updatedAt": PRIVACY_UPDATED_AT,
};

export interface SeedCategory {
  slug: string;
  name: string;
  description: string;
  iconKey: string;
  sortOrder: number;
  isPublished: boolean;
  seoTitle: string;
  seoDescription: string;
}

export const categories: SeedCategory[] = [
  {
    slug: "home-appliances",
    name: "Home Appliances",
    description: "Refrigerators, washing machines and other household appliances.",
  },
  {
    slug: "beauty-personal-care",
    name: "Beauty & Personal Care",
    description: "Skincare, cosmetics and personal care products.",
  },
  {
    slug: "electronics",
    name: "Electronics",
    description: "Mobile phones, computers and electronic accessories.",
  },
  {
    slug: "groceries-daily-essentials",
    name: "Groceries & Daily Essentials",
    description: "Food products, groceries and everyday essentials.",
  },
  {
    slug: "kitchen-household",
    name: "Kitchen & Household",
    description: "Cookware, kitchen tools and household products.",
  },
  {
    slug: "fashion-lifestyle",
    name: "Fashion & Lifestyle",
    description: "Clothing, footwear, accessories and more.",
  },
].map((c, i) => ({
  ...c,
  iconKey: c.slug,
  sortOrder: i + 1,
  isPublished: true,
  seoTitle: `${c.name} | SK AURUM`,
  seoDescription: `${c.description} Explore the ${c.name} category from SK AURUM and enquire by phone, email or WhatsApp.`,
}));

export const siteSettings = {
  phone: "+91 9380658749",
  email: "sumanthsumanth29060@gmail.com",
  whatsappNumber: "919380658749",
  socialInstagram: "",
  socialFacebook: "",
  socialYoutube: "",
  socialLinkedin: "",
  socialX: "",
  companySuffix: "",
  analyticsEnabled: false,
};

/** No openings are seeded: the careers page shows its honest empty state. */
export const careerOpenings: never[] = [];
