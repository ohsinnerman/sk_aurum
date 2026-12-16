import { beforeEach, describe, expect, it } from "vitest";
import { getTestPrisma, truncateAll } from "../src/test-utils/app.js";
import { categories, contentBlocks, siteSettings } from "./seed-data.js";
import { runSeed } from "./seed.js";

const CONTRACT_KEYS = [
  "home.hero.eyebrow",
  "home.hero.headline",
  "home.hero.tagline",
  "home.marquee",
  "about.body",
  "vision",
  "mission",
  "whyChoose.items",
  "futurePlans.body",
  "futurePlans.steps",
  "closing.headline",
  "founder.bio",
  "careers.intro",
  "careers.emptyState",
  "privacy.body",
  "privacy.updatedAt",
];

describe("seed", () => {
  const prisma = getTestPrisma();
  beforeEach(async () => {
    await truncateAll(prisma);
  });

  it("has every key listed in docs/API_CONTRACT.md and nothing else", () => {
    expect(Object.keys(contentBlocks).sort()).toEqual([...CONTRACT_KEYS].sort());
  });

  it("runs twice without duplicates and loads 6 categories and all content keys", async () => {
    await runSeed(prisma);
    await runSeed(prisma);
    expect(await prisma.category.count()).toBe(6);
    expect(await prisma.contentBlock.count()).toBe(CONTRACT_KEYS.length);
    expect(await prisma.siteSetting.count()).toBe(1);
    expect(await prisma.adminUser.count()).toBe(0);
    expect(await prisma.careerOpening.count()).toBe(0);

    const cats = await prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
    expect(cats.map((c) => c.slug)).toEqual([
      "home-appliances",
      "beauty-personal-care",
      "electronics",
      "groceries-daily-essentials",
      "kitchen-household",
      "fashion-lifestyle",
    ]);
    expect(cats.map((c) => c.sortOrder)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(cats.every((c) => c.iconKey === c.slug && c.isPublished)).toBe(true);

    const settings = await prisma.siteSetting.findUniqueOrThrow({ where: { id: "singleton" } });
    expect(settings).toMatchObject({
      phone: "+91 9380658749",
      email: "sumanthsumanth29060@gmail.com",
      whatsappNumber: "919380658749",
      companySuffix: "",
      analyticsEnabled: false,
      socialInstagram: "",
    });
  });

  it("stores the approved copy verbatim", async () => {
    await runSeed(prisma);
    const about = await prisma.contentBlock.findUniqueOrThrow({ where: { key: "about.body" } });
    expect(about.value).toBe(contentBlocks["about.body"]);
    expect(JSON.stringify(about.value)).toContain(
      "SK AURUM is an emerging Indian consumer products brand founded by Sumanth Kumar M.",
    );
    const privacy = await prisma.contentBlock.findUniqueOrThrow({ where: { key: "privacy.body" } });
    expect(JSON.stringify(privacy.value)).toContain(
      "Draft only. To be reviewed by a qualified lawyer",
    );
    expect(JSON.stringify(privacy.value)).toContain("## ");
    expect(JSON.stringify(privacy.value)).toContain("24 months");
    const steps = contentBlocks["futurePlans.steps"] as Array<{ title: string; body: string }>;
    expect(steps).toHaveLength(4);
    expect(steps.every((s) => s.body.startsWith("We aim to"))).toBe(true);
  });

  it("keeps admin edits on re-seed unless overwrite is requested", async () => {
    await runSeed(prisma);
    await prisma.contentBlock.update({ where: { key: "vision" }, data: { value: "Edited" } });
    await prisma.category.update({ where: { slug: "electronics" }, data: { name: "Edited" } });
    await prisma.siteSetting.update({ where: { id: "singleton" }, data: { phone: "123" } });
    await runSeed(prisma);
    expect((await prisma.contentBlock.findUniqueOrThrow({ where: { key: "vision" } })).value).toBe(
      "Edited",
    );
    expect((await prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } })).name).toBe(
      "Edited",
    );
    await runSeed(prisma, { overwrite: true });
    expect((await prisma.contentBlock.findUniqueOrThrow({ where: { key: "vision" } })).value).toBe(
      contentBlocks.vision,
    );
    expect((await prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } })).name).toBe(
      "Electronics",
    );
    expect((await prisma.siteSetting.findUniqueOrThrow({ where: { id: "singleton" } })).phone).toBe(
      siteSettings.phone,
    );
  });

  it("matches the brief's category table", () => {
    expect(categories.map((c) => c.name)).toEqual([
      "Home Appliances",
      "Beauty & Personal Care",
      "Electronics",
      "Groceries & Daily Essentials",
      "Kitchen & Household",
      "Fashion & Lifestyle",
    ]);
  });
});
