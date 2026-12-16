import type { LightMyRequestResponse } from "fastify";
import type { PrismaClient } from "../generated/prisma/client.js";
import { hashPassword } from "../lib/password.js";
import type { TestApp } from "./app.js";

export const TEST_PASSWORD = "Correct-Horse-Battery-9";

let cachedHash: Promise<string> | undefined;
/** One argon2 hash shared by every test user: hashing is deliberately slow. */
const testHash = () => (cachedHash ??= hashPassword(TEST_PASSWORD));

export async function createAdmin(
  prisma: PrismaClient,
  opts: { email?: string; role?: "OWNER" | "EDITOR"; password?: string } = {},
) {
  const passwordHash = opts.password ? await hashPassword(opts.password) : await testHash();
  return prisma.adminUser.create({
    data: {
      email: (opts.email ?? "owner@example.com").toLowerCase(),
      passwordHash,
      role: opts.role ?? "OWNER",
    },
  });
}

export interface Session {
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  csrf: string;
  /** Cookie + CSRF headers for a state-changing request. */
  headers: (extra?: Record<string, string>) => Record<string, string>;
  /** Cookie header only (reads). */
  cookieHeader: () => string;
}

export function cookieValue(res: LightMyRequestResponse, name: string): string | undefined {
  return res.cookies.find((c) => c.name === name)?.value;
}

export function makeSession(res: LightMyRequestResponse, userId: string, email: string): Session {
  const accessToken = cookieValue(res, "ska_at") ?? "";
  const refreshToken = cookieValue(res, "ska_rt") ?? "";
  const csrf = cookieValue(res, "ska_csrf") ?? "";
  const cookieHeader = () => `ska_at=${accessToken}; ska_rt=${refreshToken}; ska_csrf=${csrf}`;
  return {
    userId,
    email,
    accessToken,
    refreshToken,
    csrf,
    cookieHeader,
    headers: (extra = {}) => ({ cookie: cookieHeader(), "x-csrf-token": csrf, ...extra }),
  };
}

/** Creates an admin and signs in through the real login route. */
export async function signIn(
  t: TestApp,
  opts: { email?: string; role?: "OWNER" | "EDITOR" } = {},
): Promise<Session> {
  const user = await createAdmin(t.prisma, opts);
  const res = await t.app.inject({
    method: "POST",
    url: "/api/v1/admin/auth/login",
    payload: { email: user.email, password: TEST_PASSWORD },
  });
  if (res.statusCode !== 200) throw new Error(`test login failed: ${res.statusCode} ${res.body}`);
  return makeSession(res, user.id, user.email);
}

/** Shorthand for authenticated admin requests. */
export function adminRequest(t: TestApp, s: Session) {
  return (
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    payload?: unknown,
    extraHeaders: Record<string, string> = {},
  ) =>
    t.app.inject({
      method,
      url: `/api/v1/admin${path}`,
      headers:
        method === "GET" ? { cookie: s.cookieHeader(), ...extraHeaders } : s.headers(extraHeaders),
      ...(payload === undefined ? {} : { payload: payload as object }),
    });
}
