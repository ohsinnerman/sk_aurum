import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp, errBody, type TestApp } from "../../test-utils/app.js";
import { adminRequest, signIn, type Session } from "../../test-utils/auth.js";
import { createUsersService } from "./users.service.js";

describe("users", () => {
  let t: TestApp;
  let owner: Session;
  let editor: Session;
  let run: ReturnType<typeof adminRequest>;
  beforeEach(async () => {
    t = await createTestApp();
    owner = await signIn(t);
    editor = await signIn(t, { role: "EDITOR", email: "ed@example.com" });
    run = adminRequest(t, owner);
  });
  afterEach(async () => {
    await t.close();
  });

  it("is OWNER only", async () => {
    expect((await t.app.inject({ method: "GET", url: "/api/v1/admin/users" })).statusCode).toBe(
      401,
    );
    expect((await adminRequest(t, editor)("GET", "/users")).statusCode).toBe(403);
    expect(
      (
        await adminRequest(t, editor)("POST", "/users", {
          email: "x@example.com",
          password: "Strong-Password-1",
        })
      ).statusCode,
    ).toBe(403);
    expect((await adminRequest(t, editor)("DELETE", `/users/${owner.userId}`)).statusCode).toBe(
      403,
    );
    const noCsrf = await t.app.inject({
      method: "POST",
      url: "/api/v1/admin/users",
      headers: { cookie: owner.cookieHeader() },
      payload: {},
    });
    expect(noCsrf.statusCode).toBe(403);
  });

  it("lists users without password hashes", async () => {
    const res = await run("GET", "/users");
    const body = res.json<{ data: Array<Record<string, unknown>>; meta: { total: number } }>();
    expect(body.meta.total).toBe(2);
    expect(body.data.map((u) => u.role).sort()).toEqual(["EDITOR", "OWNER"]);
    expect(res.body).not.toContain("passwordHash");
    expect(res.body).not.toContain("pbkdf2");
  });

  it("creates an EDITOR who can sign in; the role cannot be chosen", async () => {
    const res = await run("POST", "/users", {
      email: "New.Editor@Example.com",
      password: "Strong-Password-1",
      role: "OWNER",
    });
    expect(res.statusCode).toBe(201);
    expect(res.json<{ data: { email: string; role: string } }>().data).toMatchObject({
      email: "new.editor@example.com",
      role: "EDITOR",
    });
    const login = await t.app.inject({
      method: "POST",
      url: "/api/v1/admin/auth/login",
      payload: { email: "new.editor@example.com", password: "Strong-Password-1" },
    });
    expect(login.statusCode).toBe(200);
    const audit = await t.prisma.auditLog.findFirstOrThrow({ where: { action: "user.create" } });
    expect(JSON.stringify(audit)).not.toContain("Strong-Password-1");
  });

  it("rejects weak passwords, bad emails and duplicates", async () => {
    for (const password of ["short", "alllowercaseletters", "123456789012", "x".repeat(200)]) {
      const res = await run("POST", "/users", { email: "w@example.com", password });
      expect(res.statusCode, password.slice(0, 10)).toBe(400);
    }
    expect(
      (await run("POST", "/users", { email: "nope", password: "Strong-Password-1" })).statusCode,
    ).toBe(400);
    const dup = await run("POST", "/users", {
      email: "ed@example.com",
      password: "Strong-Password-1",
    });
    expect(dup.statusCode).toBe(409);
    expect(errBody(dup).error.code).toBe("CONFLICT");
  });

  it("deletes a user, which ends their session; not yourself", async () => {
    const me = await run("DELETE", `/users/${owner.userId}`);
    expect(me.statusCode).toBe(409);
    const ok = await run("DELETE", `/users/${editor.userId}`);
    expect(ok.statusCode).toBe(200);
    const after = await t.app.inject({
      method: "GET",
      url: "/api/v1/admin/me",
      headers: { cookie: editor.cookieHeader() },
    });
    expect(after.statusCode).toBe(401);
    expect((await run("DELETE", "/users/missing")).statusCode).toBe(404);
  });

  it("can delete another owner while one remains", async () => {
    const other = await signIn(t, { email: "owner2@example.com" });
    expect((await run("DELETE", `/users/${other.userId}`)).statusCode).toBe(200);
  });
});

describe("users service guards", () => {
  it("refuses to delete the last owner", async () => {
    const repo = {
      findById: vi.fn().mockResolvedValue({ id: "o1", email: "o@example.com", role: "OWNER" }),
      countOwners: vi.fn().mockResolvedValue(1),
      delete: vi.fn(),
    };
    const service = createUsersService(repo as never, { record: vi.fn(), list: vi.fn() });
    await expect(
      service.remove("o1", { id: "someone-else", email: "s@example.com" }),
    ).rejects.toMatchObject({ status: 409 });
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it("turns a unique-violation race on create into a 409", async () => {
    const repo = {
      findByEmail: vi.fn().mockResolvedValue(null),
      createEditor: vi.fn().mockRejectedValue({ code: "P2002" }),
    };
    const service = createUsersService(repo as never, { record: vi.fn(), list: vi.fn() });
    await expect(
      service.createEditor(
        { email: "a@example.com", password: "Strong-Password-1" },
        { id: "o", email: "o@example.com" },
      ),
    ).rejects.toMatchObject({ status: 409 });
  });
});
