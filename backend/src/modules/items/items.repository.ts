import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

const withMedia = {
  media: { orderBy: { sortOrder: "asc" }, include: { media: true } },
} as const satisfies Prisma.ProductItemInclude;

export function createItemsRepository(prisma: PrismaClient) {
  return {
    async list(where: Prisma.ProductItemWhereInput, skip: number, take: number) {
      const [rows, total] = await Promise.all([
        prisma.productItem.findMany({
          where,
          orderBy: [{ categoryId: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
          skip,
          take,
          include: withMedia,
        }),
        prisma.productItem.count({ where }),
      ]);
      return { rows, total };
    },
    findById: (id: string) => prisma.productItem.findUnique({ where: { id }, include: withMedia }),
    categoryExists: async (id: string) => (await prisma.category.count({ where: { id } })) > 0,
    async nextSortOrder(categoryId: string): Promise<number> {
      const max = await prisma.productItem.aggregate({
        where: { categoryId },
        _max: { sortOrder: true },
      });
      return (max._max.sortOrder ?? 0) + 1;
    },
    create: (data: Prisma.ProductItemUncheckedCreateInput) =>
      prisma.productItem.create({ data, include: withMedia }),
    update: (id: string, data: Prisma.ProductItemUpdateInput) =>
      prisma.productItem.update({ where: { id }, data, include: withMedia }),
    delete: (id: string) => prisma.productItem.delete({ where: { id } }),
    async galleryAssets(itemId: string) {
      const rows = await prisma.itemMedia.findMany({ where: { itemId }, include: { media: true } });
      return rows.map((r) => r.media);
    },
    async idsInCategory(categoryId: string): Promise<string[]> {
      const rows = await prisma.productItem.findMany({
        where: { categoryId },
        select: { id: true },
      });
      return rows.map((r) => r.id);
    },
    async setOrder(ids: string[]): Promise<void> {
      // Separate updates (D1 has no transactions); saving the order again repairs a partial failure.
      await Promise.all(
        ids.map((id, index) =>
          prisma.productItem.update({ where: { id }, data: { sortOrder: index + 1 } }),
        ),
      );
    },
    async galleryIds(itemId: string): Promise<string[]> {
      const rows = await prisma.itemMedia.findMany({
        where: { itemId },
        select: { mediaId: true },
      });
      return rows.map((r) => r.mediaId);
    },
    async setGalleryOrder(itemId: string, ids: string[]): Promise<void> {
      // Separate updates (D1 has no transactions); saving the order again repairs a partial failure.
      await Promise.all(
        ids.map((mediaId, index) =>
          prisma.itemMedia.update({
            where: { itemId_mediaId: { itemId, mediaId } },
            data: { sortOrder: index + 1 },
          }),
        ),
      );
    },
  };
}
export type ItemsRepository = ReturnType<typeof createItemsRepository>;
