import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

const orderedMedia = {
  orderBy: { sortOrder: "asc" },
  include: { media: true },
} as const satisfies Prisma.Category$mediaArgs;

const publicItems = {
  where: { isPublished: true },
  orderBy: { sortOrder: "asc" },
  include: { media: { orderBy: { sortOrder: "asc" }, include: { media: true } } },
} as const satisfies Prisma.Category$itemsArgs;

export function createCategoriesRepository(prisma: PrismaClient) {
  return {
    listPublished: () =>
      prisma.category.findMany({
        where: { isPublished: true },
        orderBy: { sortOrder: "asc" },
        include: { media: { ...orderedMedia, take: 1 } },
      }),

    findPublishedBySlug: (slug: string) =>
      prisma.category.findFirst({
        where: { slug, isPublished: true },
        include: { media: orderedMedia, items: publicItems },
      }),

    // ---- admin ----
    listAll: () =>
      prisma.category.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: { media: orderedMedia, _count: { select: { items: true } } },
      }),

    findById: (id: string) =>
      prisma.category.findUnique({
        where: { id },
        include: { media: orderedMedia, _count: { select: { items: true } } },
      }),

    async nextSortOrder(): Promise<number> {
      const max = await prisma.category.aggregate({ _max: { sortOrder: true } });
      return (max._max.sortOrder ?? 0) + 1;
    },

    create: (data: Prisma.CategoryCreateInput) =>
      prisma.category.create({
        data,
        include: { media: orderedMedia, _count: { select: { items: true } } },
      }),

    update: (id: string, data: Prisma.CategoryUpdateInput) =>
      prisma.category.update({
        where: { id },
        data,
        include: { media: orderedMedia, _count: { select: { items: true } } },
      }),

    countItems: (id: string) => prisma.productItem.count({ where: { categoryId: id } }),
    delete: (id: string) => prisma.category.delete({ where: { id } }),

    async allIds(): Promise<string[]> {
      const rows = await prisma.category.findMany({ select: { id: true } });
      return rows.map((r) => r.id);
    },
    async setOrder(ids: string[]): Promise<void> {
      // Separate updates (D1 has no transactions); saving the order again repairs a partial failure.
      await Promise.all(
        ids.map((id, index) =>
          prisma.category.update({ where: { id }, data: { sortOrder: index + 1 } }),
        ),
      );
    },

    async galleryIds(categoryId: string): Promise<string[]> {
      const rows = await prisma.categoryMedia.findMany({
        where: { categoryId },
        select: { mediaId: true },
      });
      return rows.map((r) => r.mediaId);
    },
    async setGalleryOrder(categoryId: string, ids: string[]): Promise<void> {
      // Separate updates (D1 has no transactions); saving the order again repairs a partial failure.
      await Promise.all(
        ids.map((mediaId, index) =>
          prisma.categoryMedia.update({
            where: { categoryId_mediaId: { categoryId, mediaId } },
            data: { sortOrder: index + 1 },
          }),
        ),
      );
    },
    /** Media ids attached to this category, so storage can be cleaned up after a delete. */
    async galleryAssets(categoryId: string) {
      const rows = await prisma.categoryMedia.findMany({
        where: { categoryId },
        include: { media: true },
      });
      return rows.map((r) => r.media);
    },
  };
}
export type CategoriesRepository = ReturnType<typeof createCategoriesRepository>;
