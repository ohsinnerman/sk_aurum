import { z } from "zod";
import { listEnvelope } from "../../lib/envelope.js";
import { paginationQuerySchema } from "../../lib/pagination.js";

export const auditQuery = paginationQuerySchema.extend({
  entity: z.string().max(60).optional(),
  action: z.string().max(80).optional(),
});

export const auditEntrySchema = z.object({
  id: z.string(),
  actorId: z.string().nullable(),
  actorEmail: z.string().nullable(),
  action: z.string(),
  entity: z.string(),
  entityId: z.string().nullable(),
  diff: z.unknown(),
  createdAt: z.string(),
});

export const auditListResponse = listEnvelope(auditEntrySchema);
