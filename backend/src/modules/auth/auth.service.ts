import type { FastifyBaseLogger } from "fastify";
import type { Env } from "../../config/env.js";
import type { Clock } from "../../lib/clock.js";
import { AppError, unauthenticated } from "../../lib/errors.js";
import { hashIp } from "../../lib/hash.js";
import { randomUUID } from "node:crypto";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import type { AuditService } from "../audit/audit.service.js";
import type { AuthRepository } from "./auth.repository.js";
import {
  createCsrfToken,
  hashRefreshToken,
  newRefreshToken,
  parseDurationSeconds,
  signAccessToken,
  verifyAccessToken,
  verifyCsrf,
} from "./auth.tokens.js";
import type { AdminPrincipal } from "../../types/fastify.js";

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MINUTES = 15;
const GENERIC_LOGIN_ERROR = "Invalid email or password";

const newFamilyId = (): string => randomUUID();

export interface ClientInfo {
  ip: string;
  userAgent: string | null;
}

export interface SessionTokens {
  user: { id: string; email: string; role: "OWNER" | "EDITOR" };
  accessToken: string;
  accessMaxAgeSeconds: number;
  refreshToken: string;
  refreshMaxAgeSeconds: number;
  csrfToken: string;
}

export interface AuthDeps {
  repo: AuthRepository;
  env: Env;
  clock: Clock;
  audit: AuditService;
  log: Pick<FastifyBaseLogger, "warn">;
}

export function createAuthService(deps: AuthDeps) {
  const { repo, env, clock, audit } = deps;
  const refreshTtlSeconds = env.REFRESH_TOKEN_TTL_DAYS * 86_400;

  // Verified against when the account is unknown or locked, so response time does not reveal which.
  let dummyHash: Promise<string> | undefined;
  const burnTime = async (password: string): Promise<void> => {
    dummyHash ??= hashPassword("sk-aurum-dummy-password");
    await verifyPassword(await dummyHash, password);
  };

  const clientFields = (client: ClientInfo) => ({
    userAgent: client.userAgent?.slice(0, 255) ?? null,
    ipHash: hashIp(client.ip, env.IP_HASH_SALT),
  });

  async function issueSession(
    user: { id: string; email: string; role: "OWNER" | "EDITOR" },
    familyId: string,
    client: ClientInfo,
  ): Promise<SessionTokens> {
    const now = clock();
    const refresh = newRefreshToken();
    await repo.createRefreshToken({
      userId: user.id,
      tokenHash: refresh.hash,
      familyId,
      expiresAt: new Date(now.getTime() + refreshTtlSeconds * 1000),
      ...clientFields(client),
    });
    return buildTokens(user, familyId, refresh.token);
  }

  async function buildTokens(
    user: { id: string; email: string; role: "OWNER" | "EDITOR" },
    familyId: string,
    refreshToken: string,
  ): Promise<SessionTokens> {
    const access = await signAccessToken(
      { sub: user.id, role: user.role, sid: familyId },
      env,
      clock,
    );
    return {
      user: { id: user.id, email: user.email, role: user.role },
      accessToken: access.token,
      accessMaxAgeSeconds: access.expiresInSeconds,
      refreshToken,
      refreshMaxAgeSeconds: refreshTtlSeconds,
      csrfToken: createCsrfToken(env.CSRF_SECRET, familyId),
    };
  }

  return {
    async login(input: { email: string; password: string }, client: ClientInfo) {
      const now = clock();
      const user = await repo.findUserByEmail(input.email);
      if (!user) {
        await burnTime(input.password);
        await audit.record({
          actor: null,
          action: "auth.login.failed",
          entity: "AdminUser",
          diff: { reason: "unknown-email" },
        });
        throw unauthenticated(GENERIC_LOGIN_ERROR);
      }
      const actor = { id: user.id, email: user.email };

      if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
        await burnTime(input.password);
        await audit.record({
          actor,
          action: "auth.login.locked",
          entity: "AdminUser",
          entityId: user.id,
          diff: { lockedUntil: user.lockedUntil.toISOString() },
        });
        throw unauthenticated(GENERIC_LOGIN_ERROR);
      }

      if (!(await verifyPassword(user.passwordHash, input.password))) {
        // An expired lock starts a fresh count.
        const previous = user.lockedUntil ? 0 : user.failedAttempts;
        const failedAttempts = previous + 1;
        const lock = failedAttempts >= MAX_FAILED_ATTEMPTS;
        await repo.setLoginFailure(user.id, {
          failedAttempts: lock ? 0 : failedAttempts,
          lockedUntil: lock ? new Date(now.getTime() + LOCKOUT_MINUTES * 60_000) : null,
        });
        await audit.record({
          actor,
          action: lock ? "auth.login.lockout" : "auth.login.failed",
          entity: "AdminUser",
          entityId: user.id,
          diff: { failedAttempts },
        });
        throw unauthenticated(GENERIC_LOGIN_ERROR);
      }

      await repo.setLoginSuccess(user.id, now);
      const familyId = newFamilyId();
      const session = await issueSession(user, familyId, client);
      await audit.record({ actor, action: "auth.login", entity: "AdminUser", entityId: user.id });
      return session;
    },

    async refresh(
      input: { refreshToken: string | undefined; csrfCookie?: string; csrfHeader?: string },
      client: ClientInfo,
    ) {
      const now = clock();
      if (!input.refreshToken) throw unauthenticated();
      const record = await repo.findRefreshToken(hashRefreshToken(input.refreshToken));
      if (!record) throw unauthenticated();

      if (record.revokedAt) {
        // A revoked token being replayed means it was stolen (or a client is broken): kill the session.
        const revoked = await repo.revokeFamily(record.familyId, now);
        await audit.record({
          actor: null,
          action: "auth.refresh.reuse",
          entity: "AdminUser",
          entityId: record.userId,
          diff: { familyId: record.familyId, revokedTokens: revoked },
        });
        deps.log.warn({ userId: record.userId }, "refresh token reuse detected; family revoked");
        throw unauthenticated();
      }
      if (record.expiresAt.getTime() <= now.getTime()) throw unauthenticated();
      if (!verifyCsrf(env.CSRF_SECRET, record.familyId, input.csrfCookie, input.csrfHeader)) {
        throw csrfError();
      }

      const user = await repo.findUserById(record.userId);
      if (!user) throw unauthenticated();

      const next = newRefreshToken();
      const created = await repo.rotateRefreshToken(record.id, now, {
        userId: user.id,
        tokenHash: next.hash,
        familyId: record.familyId,
        expiresAt: new Date(now.getTime() + refreshTtlSeconds * 1000),
        ...clientFields(client),
      });
      if (!created) {
        // Lost a race with another use of the same token: treat as reuse.
        await repo.revokeFamily(record.familyId, now);
        throw unauthenticated();
      }
      return buildTokens(user, record.familyId, next.token);
    },

    /** Idempotent: unknown or missing tokens still succeed so the client can always clear its state. */
    async logout(input: {
      refreshToken: string | undefined;
      csrfCookie?: string;
      csrfHeader?: string;
    }): Promise<void> {
      if (!input.refreshToken) return;
      const record = await repo.findRefreshToken(hashRefreshToken(input.refreshToken));
      if (!record) return;
      if (!verifyCsrf(env.CSRF_SECRET, record.familyId, input.csrfCookie, input.csrfHeader)) {
        throw csrfError();
      }
      await repo.revokeFamily(record.familyId, clock());
      const user = await repo.findUserById(record.userId);
      await audit.record({
        actor: user ? { id: user.id, email: user.email } : null,
        action: "auth.logout",
        entity: "AdminUser",
        entityId: record.userId,
      });
    },

    /** Resolves an access token to an admin. Null for anything invalid. */
    async authenticate(accessToken: string | undefined): Promise<AdminPrincipal | null> {
      if (!accessToken) return null;
      const claims = await verifyAccessToken(accessToken, env, clock);
      if (!claims) return null;
      const user = await repo.findUserById(claims.sub);
      if (!user) return null;
      return { id: user.id, email: user.email, role: user.role, sid: claims.sid };
    },

    /** Used by the CSRF guard for admin writes. */
    csrfValid(sid: string, cookie: string | undefined, header: string | undefined): boolean {
      return verifyCsrf(env.CSRF_SECRET, sid, cookie, header);
    },

    cookieMaxAges() {
      return {
        access: parseDurationSeconds(env.ACCESS_TOKEN_TTL),
        refresh: refreshTtlSeconds,
      };
    },
  };
}
export type AuthService = ReturnType<typeof createAuthService>;

/** 403 FORBIDDEN with `details.code = "CSRF"` so clients can tell it from a permission error. */
export const csrfError = () =>
  new AppError("FORBIDDEN", "Invalid or missing CSRF token", { code: "CSRF" });
