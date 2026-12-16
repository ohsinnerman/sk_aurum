import { beforeEach, describe, expect, it } from "vitest";
import { getTestPrisma, truncateAll } from "../test-utils/app.js";
import { AdminAccountError, createAdminAccount } from "./admin-account.js";
import { verifyPassword } from "./password.js";

describe("createAdminAccount (admin:create)", () => {
  const prisma = getTestPrisma();
  beforeEach(async () => {
    await truncateAll(prisma);
  });

  it("creates an OWNER with an argon2id hash and a normalised email", async () => {
    const res = await createAdminAccount(prisma, {
      email: " Boss@Example.com ",
      password: "Strong-Password-1",
    });
    expect(res).toEqual({ action: "created", email: "boss@example.com" });
    const user = await prisma.adminUser.findUniqueOrThrow({ where: { email: "boss@example.com" } });
    expect(user.role).toBe("OWNER");
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    expect(user.passwordHash).not.toContain("Strong-Password-1");
    expect(await verifyPassword(user.passwordHash, "Strong-Password-1")).toBe(true);
  });

  it("enforces a strong password and a valid email", async () => {
    await expect(
      createAdminAccount(prisma, { email: "a@example.com", password: "short" }),
    ).rejects.toThrow(AdminAccountError);
    await expect(
      createAdminAccount(prisma, { email: "a@example.com", password: "alllowercaseletters" }),
    ).rejects.toThrow(/at least two/);
    await expect(
      createAdminAccount(prisma, { email: "not-an-email", password: "Strong-Password-1" }),
    ).rejects.toThrow(/valid email/);
    expect(await prisma.adminUser.count()).toBe(0);
  });

  it("refuses an existing email unless --reset-password, which also signs everyone out", async () => {
    await createAdminAccount(prisma, { email: "boss@example.com", password: "Strong-Password-1" });
    await expect(
      createAdminAccount(prisma, { email: "boss@example.com", password: "Another-Password-2" }),
    ).rejects.toThrow(/already exists/);
    const user = await prisma.adminUser.findUniqueOrThrow({ where: { email: "boss@example.com" } });
    await prisma.adminUser.update({
      where: { id: user.id },
      data: { failedAttempts: 4, lockedUntil: new Date(Date.now() + 1e6) },
    });
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: "h",
        familyId: "f",
        expiresAt: new Date(Date.now() + 1e6),
      },
    });
    const res = await createAdminAccount(prisma, {
      email: "boss@example.com",
      password: "Another-Password-2",
      resetPassword: true,
    });
    expect(res.action).toBe("reset");
    const after = await prisma.adminUser.findUniqueOrThrow({ where: { id: user.id } });
    expect(await verifyPassword(after.passwordHash, "Another-Password-2")).toBe(true);
    expect(after).toMatchObject({ failedAttempts: 0, lockedUntil: null, role: "OWNER" });
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
  });
});
