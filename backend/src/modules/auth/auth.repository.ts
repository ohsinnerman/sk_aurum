import type { PrismaClient } from "../../generated/prisma/client.js";

export interface NewRefreshToken {
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  userAgent: string | null;
  ipHash: string | null;
}

export function createAuthRepository(prisma: PrismaClient) {
  return {
    findUserByEmail: (email: string) => prisma.adminUser.findUnique({ where: { email } }),
    findUserById: (id: string) => prisma.adminUser.findUnique({ where: { id } }),

    async setLoginFailure(
      id: string,
      data: { failedAttempts: number; lockedUntil: Date | null },
    ): Promise<void> {
      await prisma.adminUser.update({ where: { id }, data });
    },
    async setLoginSuccess(id: string, now: Date): Promise<void> {
      await prisma.adminUser.update({
        where: { id },
        data: { failedAttempts: 0, lockedUntil: null, lastLoginAt: now },
      });
    },

    async createRefreshToken(data: NewRefreshToken) {
      return prisma.refreshToken.create({ data });
    },
    findRefreshToken: (tokenHash: string) =>
      prisma.refreshToken.findUnique({ where: { tokenHash } }),

    /**
     * Atomically revokes `oldId` (only if still active) and issues its successor in the same
     * family. Returns null when someone else already consumed the token.
     */
    async rotateRefreshToken(oldId: string, now: Date, next: NewRefreshToken) {
      return prisma.$transaction(async (tx) => {
        const claimed = await tx.refreshToken.updateMany({
          where: { id: oldId, revokedAt: null },
          data: { revokedAt: now },
        });
        if (claimed.count === 0) return null;
        const created = await tx.refreshToken.create({ data: next });
        await tx.refreshToken.update({ where: { id: oldId }, data: { replacedById: created.id } });
        return created;
      });
    },

    async revokeFamily(familyId: string, now: Date): Promise<number> {
      const res = await prisma.refreshToken.updateMany({
        where: { familyId, revokedAt: null },
        data: { revokedAt: now },
      });
      return res.count;
    },
  };
}
export type AuthRepository = ReturnType<typeof createAuthRepository>;
