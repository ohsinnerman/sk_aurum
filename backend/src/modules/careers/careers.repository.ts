import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

export interface NewInterest {
  name: string;
  email: string;
  roleInterest: string;
  message: string;
  resumeUrl: string | null;
  openingId: string | null;
  ipHash: string;
}

export function createCareersRepository(prisma: PrismaClient) {
  return {
    listActiveOpenings: () =>
      prisma.careerOpening.findMany({
        where: { isActive: true },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
    openingExists: async (id: string) => (await prisma.careerOpening.count({ where: { id } })) > 0,
    createInterest: (data: NewInterest) => prisma.careerInterest.create({ data }),
    notifyEmail: async () =>
      (
        await prisma.siteSetting.findUnique({
          where: { id: "singleton" },
          select: { email: true },
        })
      )?.email ?? null,

    // ---- admin ----
    async listOpenings(skip: number, take: number) {
      const [rows, total] = await prisma.$transaction([
        prisma.careerOpening.findMany({
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip,
          take,
          include: { _count: { select: { interests: true } } },
        }),
        prisma.careerOpening.count(),
      ]);
      return { rows, total };
    },
    findOpening: (id: string) =>
      prisma.careerOpening.findUnique({
        where: { id },
        include: { _count: { select: { interests: true } } },
      }),
    createOpening: (data: Prisma.CareerOpeningCreateInput) =>
      prisma.careerOpening.create({
        data,
        include: { _count: { select: { interests: true } } },
      }),
    updateOpening: (id: string, data: Prisma.CareerOpeningUpdateInput) =>
      prisma.careerOpening.update({
        where: { id },
        data,
        include: { _count: { select: { interests: true } } },
      }),
    deleteOpening: (id: string) => prisma.careerOpening.delete({ where: { id } }),

    async listInterests(skip: number, take: number) {
      const [rows, total] = await prisma.$transaction([
        prisma.careerInterest.findMany({
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip,
          take,
          include: { opening: { select: { title: true } } },
        }),
        prisma.careerInterest.count(),
      ]);
      return { rows, total };
    },
    exportInterests: (take: number) =>
      prisma.careerInterest.findMany({
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take,
        include: { opening: { select: { title: true } } },
      }),
  };
}
export type CareersRepository = ReturnType<typeof createCareersRepository>;
