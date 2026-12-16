import type { PrismaClient } from "../../generated/prisma/client.js";

export interface AuditEntry {
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  diff: unknown;
  createdAt: Date;
}

export function createAuditRepository(prisma: PrismaClient) {
  return {
    async create(entry: AuditEntry): Promise<void> {
      await prisma.auditLog.create({
        data: {
          actorId: entry.actorId,
          actorEmail: entry.actorEmail,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId,
          // Prisma's Json input type is wider than we can express without `any`.
          diff: (entry.diff ?? undefined) as never,
          createdAt: entry.createdAt,
        },
      });
    },
    async list(opts: { skip: number; take: number; entity?: string; action?: string }) {
      const where = {
        ...(opts.entity ? { entity: opts.entity } : {}),
        ...(opts.action ? { action: opts.action } : {}),
      };
      const [rows, total] = await prisma.$transaction([
        prisma.auditLog.findMany({
          where,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: opts.skip,
          take: opts.take,
        }),
        prisma.auditLog.count({ where }),
      ]);
      return { rows, total };
    },
  };
}
export type AuditRepository = ReturnType<typeof createAuditRepository>;
