import type { PrismaClient } from "../../generated/prisma/client.js";

export function createHealthRepository(prisma: PrismaClient) {
  return {
    /** Throws when the database is unreachable. */
    async ping(): Promise<void> {
      await prisma.$queryRaw`SELECT 1`;
    },
  };
}
export type HealthRepository = ReturnType<typeof createHealthRepository>;
