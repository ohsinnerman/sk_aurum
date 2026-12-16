import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";

export function createSettingsRepository(prisma: PrismaClient) {
  return {
    get: () => prisma.siteSetting.findUnique({ where: { id: "singleton" } }),
    /** The row is created by the seed; this updates it or creates it when missing. */
    upsert: (data: Prisma.SiteSettingUncheckedCreateInput) =>
      prisma.siteSetting.upsert({
        where: { id: "singleton" },
        create: { ...data, id: "singleton" },
        update: data,
      }),
  };
}
export type SettingsRepository = ReturnType<typeof createSettingsRepository>;
