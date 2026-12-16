import type { PrismaClient } from "../../generated/prisma/client.js";

export function createContentRepository(prisma: PrismaClient) {
  return {
    listBlocks: () => prisma.contentBlock.findMany({ orderBy: { key: "asc" } }),
    getBlock: (key: string) => prisma.contentBlock.findUnique({ where: { key } }),
    upsertBlock: (key: string, value: unknown, updatedBy: string) =>
      prisma.contentBlock.upsert({
        where: { key },
        create: { key, value: value as never, updatedBy },
        update: { value: value as never, updatedBy },
      }),
    getSettings: () => prisma.siteSetting.findUnique({ where: { id: "singleton" } }),
  };
}
export type ContentRepository = ReturnType<typeof createContentRepository>;
