import { z } from "zod";
import { dataEnvelope, listEnvelope } from "../../lib/envelope.js";
import { roleSchema } from "../auth/auth.schemas.js";

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  role: roleSchema,
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
});

export const createUserBody = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(1).max(128),
});

export const userIdParams = z.object({ id: z.string().min(1).max(40) });
export const userResponse = dataEnvelope(userSchema);
export const usersResponse = listEnvelope(userSchema);
export const userDeletedResponse = dataEnvelope(z.object({ id: z.string() }));
