"use client";

import { createContext, useContext } from "react";
import type { AdminUser } from "@/lib/admin/types";

export const UserContext = createContext<AdminUser | null>(null);

/** The signed-in admin. Only valid beneath <AdminShell>. */
export function useUser(): AdminUser {
  const u = useContext(UserContext);
  if (!u) throw new Error("useUser must be used inside <AdminShell>");
  return u;
}
