import { z } from "zod";
import type { PageMeta } from "./pagination.js";

/** `{ data }` success envelope. */
export const dataEnvelope = <T extends z.ZodType>(schema: T) => z.object({ data: schema });

/** `{ data, meta }` list envelope. */
export const listEnvelope = <T extends z.ZodType>(schema: T) =>
  z.object({
    data: z.array(schema),
    meta: z.object({ page: z.number(), pageSize: z.number(), total: z.number() }),
  });

export const errorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string(),
  }),
});

export const ok = <T>(data: T): { data: T } => ({ data });
export const okList = <T>(data: T[], meta: PageMeta): { data: T[]; meta: PageMeta } => ({
  data,
  meta,
});
