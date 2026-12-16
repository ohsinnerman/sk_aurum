import { z } from "zod";
import { dataEnvelope } from "../../lib/envelope.js";

export const roleSchema = z.enum(["OWNER", "EDITOR"]);

export const loginBody = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
  password: z.string().min(1).max(128),
});

export const adminUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  role: roleSchema,
});

export const loginResponse = dataEnvelope(
  z.object({
    user: adminUserSchema,
    /** Also set as the `ska_csrf` cookie. Echo it in `x-csrf-token` on every write. */
    csrfToken: z.string(),
  }),
);

export const refreshResponse = dataEnvelope(z.object({ csrfToken: z.string() }));
export const meResponse = dataEnvelope(adminUserSchema);
