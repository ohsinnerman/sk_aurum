import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { categories, contentBlocks, siteSettings } from "./seed-data.js";

export interface SeedOptions {
  /** Overwrite rows that already exist (content edited in the admin panel is lost). Default false. */
  overwrite?: boolean;
}

export const SINGLETON_ID = "singleton";

/**
 * Idempotent: running it twice creates no duplicates. By default existing rows are left alone so
 * a re-seed never clobbers edits made by the client in the admin panel.
 * Never creates an admin user: use `pnpm --filter backend admin:create`.
 */
export async function runSeed(prisma: PrismaClient, opts: SeedOptions = {}): Promise<void> {
  const overwrite = opts.overwrite ?? false;

  for (const [key, value] of Object.entries(contentBlocks)) {
    await prisma.contentBlock.upsert({
      where: { key },
      create: { key, value: value as never },
      update: overwrite ? { value: value as never } : {},
    });
  }

  for (const c of categories) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      create: c,
      update: overwrite ? c : {},
    });
  }

  await prisma.siteSetting.upsert({
    where: { id: SINGLETON_ID },
    create: { id: SINGLETON_ID, ...siteSettings },
    update: overwrite ? siteSettings : {},
  });
}

async function main(): Promise<void> {
  try {
    process.loadEnvFile(".env");
  } catch {
    // No .env file.
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    await runSeed(prisma, { overwrite: process.env.SEED_OVERWRITE === "true" });
    console.log("Seed complete.");
  } finally {
    await prisma.$disconnect();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
