import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import type { Env } from "../../config/env.js";
import type { Clock } from "../../lib/clock.js";
import { sha256Hex } from "../../lib/hash.js";

export const ACCESS_COOKIE = "ska_at";
export const REFRESH_COOKIE = "ska_rt";
export const CSRF_COOKIE = "ska_csrf";
export const CSRF_HEADER = "x-csrf-token";

const ISSUER = "sk-aurum-api";
const AUDIENCE = "sk-aurum-admin";

const UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86_400 } as const;

/** "15m" -> 900. env.ts guarantees the format. */
export function parseDurationSeconds(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) throw new Error(`Invalid duration: ${value}`);
  return Number(match[1]) * UNIT_SECONDS[match[2] as keyof typeof UNIT_SECONDS];
}

export interface AccessClaims {
  sub: string;
  role: "OWNER" | "EDITOR";
  sid: string;
}

const key = (env: Env) => new TextEncoder().encode(env.JWT_ACCESS_SECRET);

export async function signAccessToken(
  claims: AccessClaims,
  env: Env,
  clock: Clock,
): Promise<{ token: string; expiresInSeconds: number }> {
  const ttl = parseDurationSeconds(env.ACCESS_TOKEN_TTL);
  const nowSeconds = Math.floor(clock().getTime() / 1000);
  const token = await new SignJWT({ role: claims.role, sid: claims.sid })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(claims.sub)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(nowSeconds)
    .setExpirationTime(nowSeconds + ttl)
    .sign(key(env));
  return { token, expiresInSeconds: ttl };
}

/** Returns the claims, or null for any tampered, expired, wrong-secret or malformed token. */
export async function verifyAccessToken(
  token: string,
  env: Env,
  clock: Clock,
): Promise<AccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key(env), {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
      currentDate: clock(),
    });
    const { sub, role, sid } = payload as { sub?: unknown; role?: unknown; sid?: unknown };
    if (
      typeof sub !== "string" ||
      typeof sid !== "string" ||
      (role !== "OWNER" && role !== "EDITOR")
    ) {
      return null;
    }
    return { sub, role, sid };
  } catch {
    return null;
  }
}

/** 32 random bytes, base64url. Only its sha256 is stored. */
export function newRefreshToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashRefreshToken(token) };
}

export const hashRefreshToken = (token: string): string => sha256Hex(token);

const csrfSignature = (secret: string, nonce: string, sid: string): string =>
  createHmac("sha256", secret).update(`${nonce}.${sid}`).digest("base64url");

/** Double-submit CSRF token: `nonce.hmac(nonce.sessionId)`. Bound to the session. */
export function createCsrfToken(secret: string, sid: string): string {
  const nonce = randomBytes(16).toString("base64url");
  return `${nonce}.${csrfSignature(secret, nonce, sid)}`;
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Cookie and header must match AND carry a valid signature for this session. */
export function verifyCsrf(
  secret: string,
  sid: string,
  cookie: string | undefined,
  header: string | undefined,
): boolean {
  if (!cookie || !header || !safeEqual(cookie, header)) return false;
  const dot = header.indexOf(".");
  if (dot < 1) return false;
  const nonce = header.slice(0, dot);
  const sig = header.slice(dot + 1);
  return safeEqual(sig, csrfSignature(secret, nonce, sid));
}
