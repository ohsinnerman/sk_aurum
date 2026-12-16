import type { FastifyBaseLogger } from "fastify";
import type { Clock } from "../../lib/clock.js";
import { buildMeta, parsePagination } from "../../lib/pagination.js";
import type { AuditRepository } from "./audit.repository.js";

export interface AuditActor {
  id: string;
  email: string;
}

export interface AuditRecord {
  actor: AuditActor | null;
  action: string;
  entity: string;
  entityId?: string | null;
  diff?: unknown;
}

export function createAuditService(
  repo: AuditRepository,
  clock: Clock,
  log: Pick<FastifyBaseLogger, "error">,
) {
  return {
    /**
     * Writes an audit row. A failing audit write is logged but never blocks the action it
     * describes (the business change has already been committed).
     */
    async record(entry: AuditRecord): Promise<void> {
      try {
        await repo.create({
          actorId: entry.actor?.id ?? null,
          actorEmail: entry.actor?.email ?? null,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId ?? null,
          diff: entry.diff ?? null,
          createdAt: clock(),
        });
      } catch (err) {
        log.error({ err, action: entry.action }, "failed to write audit log");
      }
    },
    async list(query: { page: number; pageSize: number; entity?: string; action?: string }) {
      const page = parsePagination(query);
      const { rows, total } = await repo.list({
        skip: page.skip,
        take: page.take,
        entity: query.entity,
        action: query.action,
      });
      return {
        items: rows.map((r) => ({
          id: r.id,
          actorId: r.actorId,
          actorEmail: r.actorEmail,
          action: r.action,
          entity: r.entity,
          entityId: r.entityId,
          diff: r.diff,
          createdAt: r.createdAt.toISOString(),
        })),
        meta: buildMeta(page, total),
      };
    },
  };
}
export type AuditService = ReturnType<typeof createAuditService>;
