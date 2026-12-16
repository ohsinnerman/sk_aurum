import type { AdminUser } from "../../generated/prisma/client.js";
import { conflict, notFound } from "../../lib/errors.js";
import { assertStrongPassword, hashPassword } from "../../lib/password.js";
import { isUniqueViolation } from "../../lib/prisma-errors.js";
import { buildMeta } from "../../lib/pagination.js";
import type { AuditActor, AuditService } from "../audit/audit.service.js";
import type { UsersRepository } from "./users.repository.js";

const toUser = (u: AdminUser) => ({
  id: u.id,
  email: u.email,
  role: u.role,
  lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
  createdAt: u.createdAt.toISOString(),
});

export function createUsersService(repo: UsersRepository, audit: AuditService) {
  return {
    async list() {
      const rows = await repo.list();
      return {
        items: rows.map(toUser),
        meta: buildMeta({ page: 1, pageSize: rows.length }, rows.length),
      };
    },

    /** Creates an EDITOR with a password chosen by the owner (no invite emails in phase 1). */
    async createEditor(input: { email: string; password: string }, actor: AuditActor) {
      assertStrongPassword(input.password);
      if (await repo.findByEmail(input.email))
        throw conflict("A user with this email already exists");
      let user;
      try {
        user = await repo.createEditor(input.email, await hashPassword(input.password));
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict("A user with this email already exists");
        throw err;
      }
      await audit.record({
        actor,
        action: "user.create",
        entity: "AdminUser",
        entityId: user.id,
        diff: { email: user.email, role: user.role },
      });
      return toUser(user);
    },

    async remove(id: string, actor: AuditActor) {
      const user = await repo.findById(id);
      if (!user) throw notFound("User not found");
      if (user.id === actor.id) throw conflict("You cannot delete your own account");
      if (user.role === "OWNER" && (await repo.countOwners()) <= 1) {
        throw conflict("The last owner cannot be deleted");
      }
      await repo.delete(id);
      await audit.record({
        actor,
        action: "user.delete",
        entity: "AdminUser",
        entityId: id,
        diff: { email: user.email, role: user.role },
      });
      return { id };
    },
  };
}
export type UsersService = ReturnType<typeof createUsersService>;
