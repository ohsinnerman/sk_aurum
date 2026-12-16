import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

export interface NewAsset {
  url: string;
  publicId: string;
  alt: string;
  width: number;
  height: number;
  mimeType: string;
  bytes: number;
  blurDataUrl: string;
  variants: unknown;
}

export function createMediaRepository(prisma: PrismaClient) {
  return {
    categoryExists: async (id: string) => (await prisma.category.count({ where: { id } })) > 0,
    itemExists: async (id: string) => (await prisma.productItem.count({ where: { id } })) > 0,

    /** Creates the asset and, when given, attaches it at the end of a gallery (one transaction). */
    async create(data: NewAsset, attach: { categoryId?: string; itemId?: string }) {
      return prisma.$transaction(async (tx) => {
        const asset = await tx.mediaAsset.create({
          data: { ...data, variants: data.variants as never },
        });
        if (attach.categoryId) {
          const max = await tx.categoryMedia.aggregate({
            where: { categoryId: attach.categoryId },
            _max: { sortOrder: true },
          });
          await tx.categoryMedia.create({
            data: {
              categoryId: attach.categoryId,
              mediaId: asset.id,
              sortOrder: (max._max.sortOrder ?? 0) + 1,
            },
          });
        }
        if (attach.itemId) {
          const max = await tx.itemMedia.aggregate({
            where: { itemId: attach.itemId },
            _max: { sortOrder: true },
          });
          await tx.itemMedia.create({
            data: {
              itemId: attach.itemId,
              mediaId: asset.id,
              sortOrder: (max._max.sortOrder ?? 0) + 1,
            },
          });
        }
        return asset;
      });
    },

    findById: (id: string) => prisma.mediaAsset.findUnique({ where: { id } }),
    updateAlt: (id: string, alt: string) =>
      prisma.mediaAsset.update({ where: { id }, data: { alt } }),

    async list(where: Prisma.MediaAssetWhereInput, skip: number, take: number) {
      const [rows, total] = await prisma.$transaction([
        prisma.mediaAsset.findMany({
          where,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip,
          take,
        }),
        prisma.mediaAsset.count({ where }),
      ]);
      return { rows, total };
    },
  };
}
export type MediaRepository = ReturnType<typeof createMediaRepository>;
