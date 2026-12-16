import { z } from "zod";
import { dataEnvelope } from "../../lib/envelope.js";

export const livenessResponse = dataEnvelope(z.object({ status: z.literal("ok") }));
export const readinessResponse = dataEnvelope(
  z.object({ status: z.literal("ok"), db: z.literal("ok") }),
);
