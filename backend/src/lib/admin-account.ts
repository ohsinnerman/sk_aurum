import { z } from "zod";
import type { PrismaClient } from "../generated/prisma/client.js";
import { passwordProblem, hashPassword } from "./password.js";

export class AdminAccountError extends Error {
  override name = "AdminAccountError";
}

const emailSchema = z.string().trim().toLowerCase().max(254).email();

export interface CreateAdminInput {
  email: string;
  password: string;
  /** Replace the password of an existing account instead of refusing. */
  resetPassword?: boolean;
}

/**
 * Creates the first OWNER (used by `pnpm --filter backend admin:create`). Never ships defaults:
 * the password comes from the caller and must be strong.
 */
export async function createAdminAccount(
  prisma: PrismaClient,
  input: CreateAdminInput,
): Promise<{ action: "created" | "reset"; email: string }> {
  const email = emailSchema.safeParse(input.email);
  if (!email.success) throw new AdminAccountError("That is not a valid email address");
  const problem = passwordProblem(input.password);
  if (problem) throw new AdminAccountError(problem);

  const existing = await prisma.adminUser.findUnique({ where: { email: email.data } });
  if (existing && !input.resetPassword) {
    throw new AdminAccountError(
      `An account for ${email.data} already exists. Use --reset-password to change its password.`,
    );
  }
  const passwordHash = await hashPassword(input.password);
  if (existing) {
    await prisma.$transaction([
      prisma.adminUser.update({
        where: { id: existing.id },
        data: { passwordHash, failedAttempts: 0, lockedUntil: null },
      }),
      // Sign out every existing session.
      prisma.refreshToken.updateMany({
        where: { userId: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    return { action: "reset", email: email.data };
  }
  await prisma.adminUser.create({ data: { email: email.data, passwordHash, role: "OWNER" } });
  return { action: "created", email: email.data };
}
