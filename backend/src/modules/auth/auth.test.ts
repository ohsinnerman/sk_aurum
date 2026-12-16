import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fixedClock } from "../../lib/clock.js";
import { hashPassword } from "../../lib/password.js";
import { sha256Hex } from "../../lib/hash.js";
import { createTestApp, errBody, TEST_NOW, type TestApp } from "../../test-utils/app.js";
import {
  TEST_PASSWORD,
  cookieValue,
  createAdmin,
  makeSession,
  signIn,
} from "../../test-utils/auth.js";
import { createAuthService, LOCKOUT_MINUTES, type AuthDeps } from "./auth.service.js";
import {
  createCsrfToken,
  hashRefreshToken,
  newRefreshToken,
  parseDurationSeconds,
  signAccessToken,
  verifyAccessToken,
  verifyCsrf,
} from "./auth.tokens.js";

const LOGIN = "/api/v1/admin/auth/login";
const REFRESH = "/api/v1/admin/auth/refresh";
const LOGOUT = "/api/v1/admin/auth/logout";
const ME = "/api/v1/admin/me";

let now = new Date(TEST_NOW);
const clock = () => new Date(now);
const advance = (ms: number) => {
  now = new Date(now.getTime() + ms);
};

describe("auth routes", () => {
  let t: TestApp;
  beforeEach(async () => {
    now = new Date(TEST_NOW);
    t = await createTestApp({ clock });
  });
  afterEach(async () => {
    await t.close();
  });

  const login = (
    email: string,
    password: string,
    extra: { remoteAddress?: string; headers?: Record<string, string> } = {},
  ) =>
    t.app.inject({
      method: "POST",
      url: LOGIN,
      payload: { email, password },
      remoteAddress: extra.remoteAddress,
      headers: extra.headers,
    });

  describe("login", () => {
    it("signs in and sets httpOnly session cookies plus a readable CSRF cookie", async () => {
      const user = await createAdmin(t.prisma);
      const res = await login("OWNER@example.com ", TEST_PASSWORD);
      expect(res.statusCode).toBe(200);
      const body = res.json<{
        data: { user: { id: string; email: string; role: string }; csrfToken: string };
      }>();
      expect(body.data.user).toEqual({ id: user.id, email: "owner@example.com", role: "OWNER" });

      const at = res.cookies.find((c) => c.name === "ska_at");
      const rt = res.cookies.find((c) => c.name === "ska_rt");
      const csrf = res.cookies.find((c) => c.name === "ska_csrf");
      expect(at).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/", maxAge: 900 });
      expect(rt).toMatchObject({
        httpOnly: true,
        sameSite: "Lax",
        path: "/api/v1/admin/auth",
        maxAge: 7 * 86400,
      });
      expect(csrf?.httpOnly).toBeFalsy();
      expect(csrf?.value).toBe(body.data.csrfToken);
      // Not marked Secure on http (COOKIE_SECURE=false in tests).
      expect(at?.secure).toBeFalsy();

      const stored = await t.prisma.refreshToken.findMany();
      expect(stored).toHaveLength(1);
      expect(stored[0]?.tokenHash).toBe(sha256Hex(rt?.value ?? ""));
      expect(stored[0]?.tokenHash).not.toBe(rt?.value);
      const dbUser = await t.prisma.adminUser.findUniqueOrThrow({ where: { id: user.id } });
      expect(dbUser.lastLoginAt?.toISOString()).toBe(TEST_NOW);
    });

    it("marks cookies Secure when COOKIE_SECURE=true", async () => {
      await t.close();
      t = await createTestApp({ clock, env: { COOKIE_SECURE: "true" } });
      await createAdmin(t.prisma);
      const res = await login("owner@example.com", TEST_PASSWORD);
      expect(res.cookies.every((c) => c.secure === true)).toBe(true);
    });

    it("rejects invalid bodies with 400", async () => {
      const res = await t.app.inject({
        method: "POST",
        url: LOGIN,
        payload: { email: "nope", password: "" },
      });
      expect(res.statusCode).toBe(400);
      expect(errBody(res).error.code).toBe("VALIDATION_ERROR");
    });

    it("gives the same generic 401 for a wrong password and an unknown email", async () => {
      await createAdmin(t.prisma);
      const wrong = await login("owner@example.com", "not-the-password");
      const unknown = await login("ghost@example.com", "not-the-password");
      expect(wrong.statusCode).toBe(401);
      expect(unknown.statusCode).toBe(401);
      expect(errBody(wrong).error.message).toBe(errBody(unknown).error.message);
      expect(errBody(wrong).error.code).toBe("UNAUTHENTICATED");
      expect(wrong.cookies).toHaveLength(0);
      const user = await t.prisma.adminUser.findUniqueOrThrow({
        where: { email: "owner@example.com" },
      });
      expect(user.failedAttempts).toBe(1);
    });

    it("locks the account for 15 minutes after 5 failures and says nothing different", async () => {
      await createAdmin(t.prisma);
      for (let i = 0; i < 5; i += 1) {
        // A different IP each time so the per-IP rate limit does not interfere.
        const res = await login("owner@example.com", "wrong-password", {
          remoteAddress: `10.0.0.${i + 1}`,
        });
        expect(res.statusCode).toBe(401);
      }
      const user = await t.prisma.adminUser.findUniqueOrThrow({
        where: { email: "owner@example.com" },
      });
      expect(user.lockedUntil?.getTime()).toBe(now.getTime() + LOCKOUT_MINUTES * 60_000);

      // The correct password is refused while locked, with the generic message.
      const locked = await login("owner@example.com", TEST_PASSWORD, {
        remoteAddress: "10.0.0.50",
      });
      expect(locked.statusCode).toBe(401);
      expect(errBody(locked).error.message).toBe("Invalid email or password");

      const actions = (await t.prisma.auditLog.findMany()).map((a) => a.action);
      expect(actions).toContain("auth.login.lockout");
      expect(actions).toContain("auth.login.locked");

      advance(LOCKOUT_MINUTES * 60_000 + 1000);
      const ok = await login("owner@example.com", TEST_PASSWORD, { remoteAddress: "10.0.0.51" });
      expect(ok.statusCode).toBe(200);
      const after = await t.prisma.adminUser.findUniqueOrThrow({
        where: { email: "owner@example.com" },
      });
      expect(after.failedAttempts).toBe(0);
      expect(after.lockedUntil).toBeNull();
    });

    it("starts a fresh failure count once a lock has expired", async () => {
      await createAdmin(t.prisma);
      for (let i = 0; i < 5; i += 1) {
        await login("owner@example.com", "wrong-password", { remoteAddress: `10.1.0.${i + 1}` });
      }
      advance(LOCKOUT_MINUTES * 60_000 + 1000);
      const res = await login("owner@example.com", "wrong-password", {
        remoteAddress: "10.1.0.99",
      });
      expect(res.statusCode).toBe(401);
      const user = await t.prisma.adminUser.findUniqueOrThrow({
        where: { email: "owner@example.com" },
      });
      expect(user.failedAttempts).toBe(1);
    });

    it("rate limits login to 5 per 15 minutes per IP + email", async () => {
      await createAdmin(t.prisma);
      const statuses: number[] = [];
      for (let i = 0; i < 6; i += 1) {
        statuses.push((await login("owner@example.com", "wrong-password")).statusCode);
      }
      expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
      // Another email from the same IP has its own budget.
      expect((await login("other@example.com", "x")).statusCode).toBe(401);
    });

    it("checks the Origin header against CORS_ORIGINS", async () => {
      await createAdmin(t.prisma);
      const bad = await login("owner@example.com", TEST_PASSWORD, {
        headers: { origin: "https://evil.example" },
      });
      expect(bad.statusCode).toBe(403);
      expect(errBody(bad).error.code).toBe("FORBIDDEN");
      const good = await login("owner@example.com", TEST_PASSWORD, {
        headers: { origin: "http://localhost:3000" },
      });
      expect(good.statusCode).toBe(200);
    });
  });

  describe("GET /admin/me and access tokens", () => {
    it("returns id, email and role for a valid session", async () => {
      const s = await signIn(t, { role: "EDITOR", email: "ed@example.com" });
      const res = await t.app.inject({
        method: "GET",
        url: ME,
        headers: { cookie: s.cookieHeader() },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({
        data: { id: s.userId, email: "ed@example.com", role: "EDITOR" },
      });
    });

    it("401s without a cookie", async () => {
      const res = await t.app.inject({ method: "GET", url: ME });
      expect(res.statusCode).toBe(401);
      expect(errBody(res).error.code).toBe("UNAUTHENTICATED");
    });

    it("401s on a tampered token", async () => {
      const s = await signIn(t);
      const [h, p, sig] = s.accessToken.split(".");
      const forgedPayload = Buffer.from(
        JSON.stringify({ sub: s.userId, role: "OWNER", sid: "x", exp: 9999999999 }),
      ).toString("base64url");
      for (const token of [
        `${h}.${p}.${sig?.slice(0, -2)}AA`,
        `${h}.${forgedPayload}.${sig}`,
        "garbage",
        "",
      ]) {
        const res = await t.app.inject({
          method: "GET",
          url: ME,
          headers: { cookie: `ska_at=${token}` },
        });
        expect(res.statusCode).toBe(401);
      }
    });

    it("401s on a token signed with another secret", async () => {
      const s = await signIn(t);
      const forged = await new SignJWT({ role: "OWNER", sid: "abc" })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(s.userId)
        .setIssuer("sk-aurum-api")
        .setAudience("sk-aurum-admin")
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode("another-secret-another-secret-000000"));
      const res = await t.app.inject({
        method: "GET",
        url: ME,
        headers: { cookie: `ska_at=${forged}` },
      });
      expect(res.statusCode).toBe(401);
    });

    it("401s on an unsigned (alg none) token", async () => {
      const s = await signIn(t);
      const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
      const token = `${enc({ alg: "none", typ: "JWT" })}.${enc({ sub: s.userId, role: "OWNER", sid: "x", iss: "sk-aurum-api", aud: "sk-aurum-admin", exp: 9999999999 })}.`;
      const res = await t.app.inject({
        method: "GET",
        url: ME,
        headers: { cookie: `ska_at=${token}` },
      });
      expect(res.statusCode).toBe(401);
    });

    it("401s once the 15 minute access token has expired (injected clock)", async () => {
      const s = await signIn(t);
      advance(14 * 60_000);
      expect(
        (await t.app.inject({ method: "GET", url: ME, headers: { cookie: s.cookieHeader() } }))
          .statusCode,
      ).toBe(200);
      advance(2 * 60_000);
      expect(
        (await t.app.inject({ method: "GET", url: ME, headers: { cookie: s.cookieHeader() } }))
          .statusCode,
      ).toBe(401);
    });

    it("401s when the user has been deleted", async () => {
      const s = await signIn(t);
      await t.prisma.adminUser.delete({ where: { id: s.userId } });
      const res = await t.app.inject({
        method: "GET",
        url: ME,
        headers: { cookie: s.cookieHeader() },
      });
      expect(res.statusCode).toBe(401);
    });

    it("rejects a token whose claims are malformed", async () => {
      const token = await new SignJWT({ role: "ROOT", sid: "abc" })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject("someone")
        .setIssuer("sk-aurum-api")
        .setAudience("sk-aurum-admin")
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(new TextEncoder().encode(t.env.JWT_ACCESS_SECRET));
      expect(await verifyAccessToken(token, t.env, clock)).toBeNull();
    });
  });

  describe("CSRF on admin writes", () => {
    it("requires the x-csrf-token header on POST/PUT/PATCH/DELETE", async () => {
      const s = await signIn(t);
      const noHeader = await t.app.inject({
        method: "POST",
        url: "/api/v1/admin/enquiries/retry-email",
        headers: { cookie: s.cookieHeader() },
      });
      expect(noHeader.statusCode).toBe(403);
      expect(errBody(noHeader).error).toMatchObject({
        code: "FORBIDDEN",
        details: { code: "CSRF" },
      });

      for (const [method, url] of [
        ["PUT", "/api/v1/admin/settings"],
        ["PATCH", "/api/v1/admin/enquiries/x"],
        ["DELETE", "/api/v1/admin/users/x"],
      ] as const) {
        const res = await t.app.inject({
          method,
          url,
          headers: { cookie: s.cookieHeader() },
          payload: {},
        });
        expect(res.statusCode, `${method} ${url}`).toBe(403);
      }
    });

    it("rejects a mismatched header, a missing cookie and a token bound to another session", async () => {
      const s = await signIn(t);
      const other = await signIn(t, { email: "second@example.com" });
      const url = "/api/v1/admin/enquiries/retry-email";
      const mismatch = await t.app.inject({
        method: "POST",
        url,
        headers: { cookie: s.cookieHeader(), "x-csrf-token": other.csrf },
      });
      expect(mismatch.statusCode).toBe(403);
      const noCookie = await t.app.inject({
        method: "POST",
        url,
        headers: { cookie: `ska_at=${s.accessToken}`, "x-csrf-token": s.csrf },
      });
      expect(noCookie.statusCode).toBe(403);
      // Matching cookie and header, but signed for a different session.
      const foreign = createCsrfToken(t.env.CSRF_SECRET, "some-other-session");
      const bound = await t.app.inject({
        method: "POST",
        url,
        headers: {
          cookie: `ska_at=${s.accessToken}; ska_csrf=${foreign}`,
          "x-csrf-token": foreign,
        },
      });
      expect(bound.statusCode).toBe(403);
    });

    it("lets GET through without a token and accepts a valid double-submit", async () => {
      const s = await signIn(t);
      expect(
        (await t.app.inject({ method: "GET", url: ME, headers: { cookie: s.cookieHeader() } }))
          .statusCode,
      ).toBe(200);
      const res = await t.app.inject({
        method: "POST",
        url: "/api/v1/admin/enquiries/retry-email",
        headers: s.headers(),
      });
      expect(res.statusCode).toBe(200);
    });

    it("returns 401, not 403, when the request is unauthenticated", async () => {
      const res = await t.app.inject({
        method: "POST",
        url: "/api/v1/admin/enquiries/retry-email",
        headers: { "x-csrf-token": "x" },
      });
      expect(res.statusCode).toBe(401);
    });
  });

  describe("refresh rotation", () => {
    it("rotates the refresh token and issues new cookies", async () => {
      const s = await signIn(t);
      advance(60_000);
      const res = await t.app.inject({ method: "POST", url: REFRESH, headers: s.headers() });
      expect(res.statusCode).toBe(200);
      const newRt = cookieValue(res, "ska_rt");
      expect(newRt).toBeTruthy();
      expect(newRt).not.toBe(s.refreshToken);
      expect(res.json<{ data: { csrfToken: string } }>().data.csrfToken).toBe(
        cookieValue(res, "ska_csrf"),
      );

      const tokens = await t.prisma.refreshToken.findMany({ orderBy: { createdAt: "asc" } });
      expect(tokens).toHaveLength(2);
      const [oldT, newT] = tokens;
      expect(oldT?.revokedAt).not.toBeNull();
      expect(oldT?.replacedById).toBe(newT?.id);
      expect(oldT?.familyId).toBe(newT?.familyId);
      expect(newT?.revokedAt).toBeNull();

      // The new session works (new access token, new csrf token).
      const next = makeSession(res, s.userId, s.email);
      expect(
        (await t.app.inject({ method: "GET", url: ME, headers: { cookie: next.cookieHeader() } }))
          .statusCode,
      ).toBe(200);
      expect(
        (
          await t.app.inject({
            method: "POST",
            url: "/api/v1/admin/enquiries/retry-email",
            headers: next.headers(),
          })
        ).statusCode,
      ).toBe(200);
    });

    it("treats reuse of a rotated token as theft and revokes the whole family", async () => {
      const s = await signIn(t);
      const first = await t.app.inject({ method: "POST", url: REFRESH, headers: s.headers() });
      const next = makeSession(first, s.userId, s.email);

      // The attacker replays the old token.
      const replay = await t.app.inject({ method: "POST", url: REFRESH, headers: s.headers() });
      expect(replay.statusCode).toBe(401);
      expect(replay.cookies.find((c) => c.name === "ska_rt")?.value).toBe("");

      // The legitimate holder of the newest token is signed out too.
      const after = await t.app.inject({ method: "POST", url: REFRESH, headers: next.headers() });
      expect(after.statusCode).toBe(401);
      expect(await t.prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
      const actions = (await t.prisma.auditLog.findMany()).map((a) => a.action);
      expect(actions).toContain("auth.refresh.reuse");
    });

    it("401s without a cookie, with an unknown token, and when expired", async () => {
      const none = await t.app.inject({ method: "POST", url: REFRESH });
      expect(none.statusCode).toBe(401);
      const unknown = await t.app.inject({
        method: "POST",
        url: REFRESH,
        headers: { cookie: "ska_rt=not-a-real-token" },
      });
      expect(unknown.statusCode).toBe(401);

      const s = await signIn(t);
      advance(8 * 86_400_000);
      const expired = await t.app.inject({ method: "POST", url: REFRESH, headers: s.headers() });
      expect(expired.statusCode).toBe(401);
    });

    it("requires a valid CSRF token and does not clear cookies for a 403", async () => {
      const s = await signIn(t);
      const res = await t.app.inject({
        method: "POST",
        url: REFRESH,
        headers: { cookie: s.cookieHeader() },
      });
      expect(res.statusCode).toBe(403);
      expect(errBody(res).error.details).toEqual({ code: "CSRF" });
      expect(res.cookies).toHaveLength(0);
      // The token was not consumed.
      const ok = await t.app.inject({ method: "POST", url: REFRESH, headers: s.headers() });
      expect(ok.statusCode).toBe(200);
    });

    it("refuses a disallowed Origin", async () => {
      const s = await signIn(t);
      const res = await t.app.inject({
        method: "POST",
        url: REFRESH,
        headers: s.headers({ origin: "https://evil.example" }),
      });
      expect(res.statusCode).toBe(403);
    });
  });

  describe("logout", () => {
    it("revokes the family, clears cookies and ends the session for refresh", async () => {
      const s = await signIn(t);
      const res = await t.app.inject({ method: "POST", url: LOGOUT, headers: s.headers() });
      expect(res.statusCode).toBe(204);
      expect(res.cookies.map((c) => c.name).sort()).toEqual(["ska_at", "ska_csrf", "ska_rt"]);
      expect(res.cookies.every((c) => c.value === "")).toBe(true);
      expect(await t.prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
      const again = await t.app.inject({ method: "POST", url: REFRESH, headers: s.headers() });
      expect(again.statusCode).toBe(401);
    });

    it("is idempotent without a session and for unknown tokens", async () => {
      expect((await t.app.inject({ method: "POST", url: LOGOUT })).statusCode).toBe(204);
      const res = await t.app.inject({
        method: "POST",
        url: LOGOUT,
        headers: { cookie: "ska_rt=nope" },
      });
      expect(res.statusCode).toBe(204);
    });

    it("rejects a known token without a CSRF token", async () => {
      const s = await signIn(t);
      const res = await t.app.inject({
        method: "POST",
        url: LOGOUT,
        headers: { cookie: s.cookieHeader() },
      });
      expect(res.statusCode).toBe(403);
      expect(await t.prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(1);
    });
  });

  describe("role guards", () => {
    it("lets OWNER and blocks EDITOR on an OWNER route", async () => {
      const owner = await signIn(t);
      const editor = await signIn(t, { role: "EDITOR", email: "ed@example.com" });
      const url = "/api/v1/admin/users";
      expect(
        (await t.app.inject({ method: "GET", url, headers: { cookie: owner.cookieHeader() } }))
          .statusCode,
      ).toBe(200);
      const res = await t.app.inject({
        method: "GET",
        url,
        headers: { cookie: editor.cookieHeader() },
      });
      expect(res.statusCode).toBe(403);
      expect(errBody(res).error.code).toBe("FORBIDDEN");
      expect((await t.app.inject({ method: "GET", url })).statusCode).toBe(401);
    });
  });
});

describe("auth tokens", () => {
  it("parses durations and rejects bad ones", () => {
    expect(parseDurationSeconds("30s")).toBe(30);
    expect(parseDurationSeconds("15m")).toBe(900);
    expect(parseDurationSeconds("2h")).toBe(7200);
    expect(parseDurationSeconds("1d")).toBe(86400);
    expect(() => parseDurationSeconds("soon")).toThrow();
  });

  it("generates 32-byte refresh tokens stored only as sha256", () => {
    const a = newRefreshToken();
    const b = newRefreshToken();
    expect(Buffer.from(a.token, "base64url")).toHaveLength(32);
    expect(a.token).not.toBe(b.token);
    expect(a.hash).toBe(hashRefreshToken(a.token));
    expect(a.hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("verifies CSRF tokens only for the right secret, session and matching pair", () => {
    const token = createCsrfToken("secret-secret-secret-secret-1234", "sid-1");
    expect(verifyCsrf("secret-secret-secret-secret-1234", "sid-1", token, token)).toBe(true);
    expect(verifyCsrf("secret-secret-secret-secret-1234", "sid-2", token, token)).toBe(false);
    expect(verifyCsrf("other-secret-other-secret-123456", "sid-1", token, token)).toBe(false);
    expect(verifyCsrf("secret-secret-secret-secret-1234", "sid-1", token, `${token}x`)).toBe(false);
    expect(verifyCsrf("secret-secret-secret-secret-1234", "sid-1", undefined, token)).toBe(false);
    expect(verifyCsrf("secret-secret-secret-secret-1234", "sid-1", token, undefined)).toBe(false);
    expect(verifyCsrf("secret-secret-secret-secret-1234", "sid-1", "nodot", "nodot")).toBe(false);
  });

  it("signs HS256 tokens that expire after the configured TTL", async () => {
    const env = (await createTestApp()).env;
    const clk = fixedClock(TEST_NOW);
    const { token, expiresInSeconds } = await signAccessToken(
      { sub: "u1", role: "OWNER", sid: "s1" },
      env,
      clk,
    );
    expect(expiresInSeconds).toBe(900);
    expect(await verifyAccessToken(token, env, clk)).toEqual({
      sub: "u1",
      role: "OWNER",
      sid: "s1",
    });
    const later = fixedClock(new Date(Date.parse(TEST_NOW) + 901_000));
    expect(await verifyAccessToken(token, env, later)).toBeNull();
  });
});

describe("auth service edge cases (stubbed repository)", () => {
  const baseUser = {
    id: "u1",
    email: "owner@example.com",
    role: "OWNER" as const,
    passwordHash: "x",
    failedAttempts: 0,
    lockedUntil: null,
    lastLoginAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  async function build(repoOverrides: Partial<AuthDeps["repo"]>) {
    const env = (await createTestApp()).env;
    const audit = { record: vi.fn().mockResolvedValue(undefined), list: vi.fn() };
    const repo = {
      findUserByEmail: vi.fn(),
      findUserById: vi.fn().mockResolvedValue(baseUser),
      setLoginFailure: vi.fn(),
      setLoginSuccess: vi.fn(),
      createRefreshToken: vi.fn(),
      findRefreshToken: vi.fn(),
      rotateRefreshToken: vi.fn(),
      revokeFamily: vi.fn().mockResolvedValue(1),
      ...repoOverrides,
    };
    const service = createAuthService({
      repo,
      env,
      clock: fixedClock(TEST_NOW),
      audit: audit,
      log: { warn: vi.fn() },
    });
    return { service, repo, audit, env };
  }

  const activeRecord = (env: { CSRF_SECRET: string }) => ({
    id: "r1",
    userId: "u1",
    tokenHash: "h",
    familyId: "fam",
    expiresAt: new Date(Date.parse(TEST_NOW) + 100_000),
    revokedAt: null,
    replacedById: null,
    userAgent: null,
    ipHash: null,
    createdAt: new Date(),
    csrf: createCsrfToken(env.CSRF_SECRET, "fam"),
  });

  it("refresh: 401 when the user vanished", async () => {
    const env = (await createTestApp()).env;
    const rec = activeRecord(env);
    const { service } = await build({
      findRefreshToken: vi.fn().mockResolvedValue(rec),
      findUserById: vi.fn().mockResolvedValue(null),
    });
    await expect(
      service.refresh(
        { refreshToken: "t", csrfCookie: rec.csrf, csrfHeader: rec.csrf },
        { ip: "1.1.1.1", userAgent: null },
      ),
    ).rejects.toMatchObject({ status: 401 });
  });

  it("refresh: treats a lost rotation race as reuse and revokes the family", async () => {
    const env = (await createTestApp()).env;
    const rec = activeRecord(env);
    const { service, repo } = await build({
      findRefreshToken: vi.fn().mockResolvedValue(rec),
      rotateRefreshToken: vi.fn().mockResolvedValue(null),
    });
    await expect(
      service.refresh(
        { refreshToken: "t", csrfCookie: rec.csrf, csrfHeader: rec.csrf },
        { ip: "1.1.1.1", userAgent: "ua" },
      ),
    ).rejects.toMatchObject({ status: 401 });
    expect(repo.revokeFamily).toHaveBeenCalledWith("fam", expect.any(Date));
  });

  it("logout: records no actor when the user is already gone", async () => {
    const env = (await createTestApp()).env;
    const rec = activeRecord(env);
    const { service, audit } = await build({
      findRefreshToken: vi.fn().mockResolvedValue(rec),
      findUserById: vi.fn().mockResolvedValue(null),
    });
    await service.logout({ refreshToken: "t", csrfCookie: rec.csrf, csrfHeader: rec.csrf });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ actor: null, action: "auth.logout" }),
    );
  });

  it("exposes cookie lifetimes and csrf validation", async () => {
    const { service, env } = await build({});
    expect(service.cookieMaxAges()).toEqual({ access: 900, refresh: 7 * 86400 });
    const token = createCsrfToken(env.CSRF_SECRET, "s");
    expect(service.csrfValid("s", token, token)).toBe(true);
  });

  it("login: burns time against a dummy hash for unknown users", async () => {
    const { service, repo } = await build({ findUserByEmail: vi.fn().mockResolvedValue(null) });
    await expect(
      service.login({ email: "a@b.co", password: "x" }, { ip: "1.1.1.1", userAgent: null }),
    ).rejects.toMatchObject({ status: 401 });
    expect(repo.findUserByEmail).toHaveBeenCalled();
  });

  it("login: a malformed stored hash fails verification instead of throwing", async () => {
    const { service } = await build({
      findUserByEmail: vi.fn().mockResolvedValue({ ...baseUser, passwordHash: "not-a-hash" }),
      setLoginFailure: vi.fn().mockResolvedValue(undefined),
    });
    await expect(
      service.login({ email: "a@b.co", password: "x" }, { ip: "1.1.1.1", userAgent: null }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it("hashes with PBKDF2-SHA256", async () => {
    expect(await hashPassword("Some-Password-12")).toMatch(/^pbkdf2-sha256\$/);
  });
});
