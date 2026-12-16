import type { PrismaClient } from "../../generated/prisma/client.js";

export function createUsersRepository(prisma: PrismaClient) {
  return {
    list: () => prisma.adminUser.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] }),
    findById: (id: string) => prisma.adminUser.findUnique({ where: { id } }),
    findByEmail: (email: string) => prisma.adminUser.findUnique({ where: { email } }),
    createEditor: (email: string, passwordHash: string) =>
      prisma.adminUser.create({ data: { email, passwordHash, role: "EDITOR" } }),
    countOwners: () => prisma.adminUser.count({ where: { role: "OWNER" } }),
    delete: (id: string) => prisma.adminUser.delete({ where: { id } }),
  };
}
export type UsersRepository = ReturnType<typeof createUsersRepository>;
