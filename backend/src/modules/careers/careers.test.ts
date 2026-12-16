import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hashIp } from "../../lib/hash.js";
import {
  createTestApp,
  errBody,
  seedTestData,
  TEST_NOW,
  type TestApp,
} from "../../test-utils/app.js";
import { adminRequest, signIn, type Session } from "../../test-utils/auth.js";

const NOW_MS = Date.parse(TEST_NOW);

const interest = (over: Record<string, unknown> = {}) => ({
  name: "Ravi Kumar",
  email: "Ravi@Example.com",
  roleInterest: "Sales executive",
  message: "I would like to be part of the SK AURUM journey.",
  resumeUrl: "https://example.com/resume.pdf",
  website: "",
  startedAt: NOW_MS - 10_000,
  ...over,
});

describe("careers (public)", () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await createTestApp();
    await seedTestData(t.prisma);
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await t.close();
  });

  const post = (body: unknown, remoteAddress?: string) =>
    t.app.inject({
      method: "POST",
      url: "/api/v1/careers/interest",
      payload: body as object,
      remoteAddress,
    });

  it("lists active openings newest first with cache headers", async () => {
    await t.prisma.careerOpening.create({
      data: {
        title: "Old",
        location: "Bengaluru",
        type: "Full-time",
        description: "d",
        createdAt: new Date("2026-01-01"),
      },
    });
    await t.prisma.careerOpening.create({
      data: {
        title: "New",
        location: "Bengaluru",
        type: "Full-time",
        description: "d",
        createdAt: new Date("2026-02-01"),
      },
    });
    await t.prisma.careerOpening.create({
      data: { title: "Closed", location: "x", type: "x", description: "d", isActive: false },
    });
    const res = await t.app.inject({ method: "GET", url: "/api/v1/careers/openings" });
    expect(res.statusCode).toBe(200);
    const data = res.json<{ data: Array<{ title: string; createdAt: string }> }>().data;
    expect(data.map((o) => o.title)).toEqual(["New", "Old"]);
    expect(data[0]?.createdAt).toBe("2026-02-01T00:00:00.000Z");
    expect(res.headers["cache-control"]).toContain("max-age=60");
    const again = await t.app.inject({
      method: "GET",
      url: "/api/v1/careers/openings",
      headers: { "if-none-match": String(res.headers.etag) },
    });
    expect(again.statusCode).toBe(304);
  });

  it("returns an empty list when there are no openings", async () => {
    const res = await t.app.inject({ method: "GET", url: "/api/v1/careers/openings" });
    expect(res.json()).toEqual({ data: [] });
  });

  it("stores an interest, hashes the IP and emails the owner", async () => {
    const opening = await t.prisma.careerOpening.create({
      data: { title: "Sales", location: "x", type: "x", description: "d" },
    });
    const res = await post(
      interest({ openingId: opening.id, name: "Ravi <b>K</b>umar" }),
      "203.0.113.5",
    );
    expect(res.statusCode).toBe(201);
    const { id, status } = res.json<{ data: { id: string; status: string } }>().data;
    expect(status).toBe("received");
    const row = await t.prisma.careerInterest.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({
      name: "Ravi Kumar",
      email: "ravi@example.com",
      roleInterest: "Sales executive",
      openingId: opening.id,
      resumeUrl: "https://example.com/resume.pdf",
      ipHash: hashIp("203.0.113.5", t.env.IP_HASH_SALT),
    });
    expect(t.mailer.sent).toHaveLength(1);
    expect(t.mailer.sent[0]?.subject).toBe("Careers interest from Ravi Kumar");
    expect(t.mailer.sent[0]?.html).not.toContain("<b>");
  });

  it("accepts a submission without resume and opening", async () => {
    const body = interest() as Record<string, unknown>;
    delete body.resumeUrl;
    expect((await post(body)).statusCode).toBe(201);
    expect((await t.prisma.careerInterest.findFirstOrThrow()).resumeUrl).toBeNull();
  });

  it("strips HTML and keeps injection strings as plain text", async () => {
    const res = await post(
      interest({
        message: '<script>alert(1)</script>\'; DROP TABLE "CareerInterest"; -- hello world',
      }),
    );
    expect(res.statusCode).toBe(201);
    const row = await t.prisma.careerInterest.findFirstOrThrow();
    expect(row.message).not.toContain("<script");
    expect(row.message).toContain("DROP TABLE");
  });

  it("validates the body", async () => {
    let n = 0;
    for (const over of [
      { name: "A" },
      { email: "bad" },
      { roleInterest: "x" },
      { message: "short" },
      { resumeUrl: "http://insecure.example/cv" },
      { resumeUrl: "not a url" },
      { resumeUrl: "javascript:alert(1)" },
      { startedAt: -5 },
      { website: 1 },
    ]) {
      const res = await post(interest(over), `192.0.2.${(n += 1)}`);
      expect(res.statusCode, JSON.stringify(over)).toBe(400);
      expect(errBody(res).error.code).toBe("VALIDATION_ERROR");
    }
    expect(await t.prisma.careerInterest.count()).toBe(0);
  });

  it("rejects text that is empty after sanitising and unknown openings", async () => {
    const res = await post(
      interest({ name: "<b></b>", roleInterest: "<i></i>", message: "<u></u><u></u><u></u>" }),
    );
    expect(res.statusCode).toBe(400);
    expect(
      (errBody(res).error.details as Array<{ field: string }>).map((d) => d.field).sort(),
    ).toEqual(["message", "name", "roleInterest"]);
    const unknown = await post(interest({ openingId: "ghost" }), "192.0.2.50");
    expect(unknown.statusCode).toBe(400);
    expect(errBody(unknown).error.details).toEqual([
      { field: "openingId", message: "Unknown opening" },
    ]);
  });

  it("discards honeypot and too-fast submissions with a 201", async () => {
    const a = await post(interest({ website: "https://spam.example" }));
    const b = await post(interest({ startedAt: NOW_MS - 500 }));
    expect([a.statusCode, b.statusCode]).toEqual([201, 201]);
    expect(await t.prisma.careerInterest.count()).toBe(0);
    expect(t.mailer.sent).toHaveLength(0);
  });

  it("rate limits to 5 per hour per IP", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1) statuses.push((await post(interest())).statusCode);
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
  });

  it("never loses the record when mail fails", async () => {
    t.mailer.setFailing(true);
    const res = await post(interest());
    expect(res.statusCode).toBe(201);
    expect(await t.prisma.careerInterest.count()).toBe(1);
  });

  it("falls back to OWNER_NOTIFY_EMAIL without settings", async () => {
    await t.prisma.siteSetting.delete({ where: { id: "singleton" } });
    await post(interest());
    expect(t.mailer.sent[0]?.to).toBe("sumanthsumanth29060@gmail.com");
  });
});

describe("careers (admin)", () => {
  let t: TestApp;
  let editor: Session;
  let run: ReturnType<typeof adminRequest>;
  beforeEach(async () => {
    t = await createTestApp();
    await seedTestData(t.prisma);
    editor = await signIn(t, { role: "EDITOR", email: "ed@example.com" });
    run = adminRequest(t, editor);
  });
  afterEach(async () => {
    await t.close();
  });

  interface Opening {
    id: string;
    title: string;
    isActive: boolean;
    interestCount: number;
  }
  const create = async (over: Record<string, unknown> = {}) => {
    const res = await run("POST", "/careers/openings", {
      title: "Sales Executive",
      location: "Bengaluru",
      type: "Full-time",
      description: "Sell things.\n\nTravel sometimes.",
      ...over,
    });
    expect(res.statusCode).toBe(201);
    return res.json<{ data: Opening }>().data;
  };

  it("requires authentication and CSRF", async () => {
    expect(
      (await t.app.inject({ method: "GET", url: "/api/v1/admin/careers/openings" })).statusCode,
    ).toBe(401);
    expect(
      (await t.app.inject({ method: "GET", url: "/api/v1/admin/careers/interests" })).statusCode,
    ).toBe(401);
    const res = await t.app.inject({
      method: "POST",
      url: "/api/v1/admin/careers/openings",
      headers: { cookie: editor.cookieHeader() },
      payload: {},
    });
    expect(res.statusCode).toBe(403);
  });

  it("creates, reads, updates, lists and deletes openings, clearing the public cache", async () => {
    expect(
      (await t.app.inject({ method: "GET", url: "/api/v1/careers/openings" })).json<{
        data: unknown[];
      }>().data,
    ).toHaveLength(0);
    const o = await create({ title: "Sales <b>Lead</b>" });
    expect(o).toMatchObject({ title: "Sales Lead", isActive: true, interestCount: 0 });
    expect(
      (await t.app.inject({ method: "GET", url: "/api/v1/careers/openings" })).json<{
        data: unknown[];
      }>().data,
    ).toHaveLength(1);

    expect((await run("GET", `/careers/openings/${o.id}`)).statusCode).toBe(200);
    const upd = await run("PATCH", `/careers/openings/${o.id}`, {
      isActive: false,
      location: "Remote",
    });
    expect(upd.json<{ data: Opening }>().data.isActive).toBe(false);
    expect(
      (await t.app.inject({ method: "GET", url: "/api/v1/careers/openings" })).json<{
        data: unknown[];
      }>().data,
    ).toHaveLength(0);
    const audit = await t.prisma.auditLog.findFirstOrThrow({ where: { action: "opening.update" } });
    expect(audit.diff).toMatchObject({ isActive: { from: true, to: false } });

    const list = await run("GET", "/careers/openings?pageSize=1");
    expect(list.json<{ meta: unknown }>().meta).toEqual({ page: 1, pageSize: 1, total: 1 });
    expect((await run("DELETE", `/careers/openings/${o.id}`)).statusCode).toBe(200);
    expect((await run("GET", `/careers/openings/${o.id}`)).statusCode).toBe(404);
    expect((await run("DELETE", `/careers/openings/${o.id}`)).statusCode).toBe(404);
  });

  it("validates opening input", async () => {
    expect((await run("POST", "/careers/openings", { title: "x" })).statusCode).toBe(400);
    expect(
      (
        await run("POST", "/careers/openings", {
          title: "<b></b>",
          location: "a",
          type: "b",
          description: "c",
        })
      ).statusCode,
    ).toBe(400);
    const o = await create();
    expect((await run("PATCH", `/careers/openings/${o.id}`, {})).statusCode).toBe(400);
    expect((await run("PATCH", `/careers/openings/${o.id}`, { title: "<b></b>" })).statusCode).toBe(
      400,
    );
    expect(
      (await run("PATCH", "/careers/openings/missing", { title: "Fine title" })).statusCode,
    ).toBe(404);
  });

  it("updates every opening field", async () => {
    const o = await create();
    const res = await run("PATCH", `/careers/openings/${o.id}`, {
      title: "New title",
      location: "Mysuru",
      type: "Part-time",
      description: "New <i>desc</i>",
    });
    expect(res.json<{ data: { description: string; type: string } }>().data).toMatchObject({
      description: "New desc",
      type: "Part-time",
    });
  });

  it("lists interests newest first with pagination and exports a safe CSV", async () => {
    const o = await create();
    await t.prisma.careerInterest.create({
      data: {
        name: '=HYPERLINK("http://evil")',
        email: "a@example.com",
        roleInterest: "Sales",
        message: 'Hello, "world"\nline',
        openingId: o.id,
        createdAt: new Date("2026-01-01"),
      },
    });
    await t.prisma.careerInterest.create({
      data: {
        name: "Second",
        email: "b@example.com",
        roleInterest: "Ops",
        message: "Another message here",
        createdAt: new Date("2026-02-01"),
      },
    });
    const list = await run("GET", "/careers/interests?pageSize=1");
    const body = list.json<{
      data: Array<{ name: string; openingTitle: string | null }>;
      meta: unknown;
    }>();
    expect(body.data.map((i) => i.name)).toEqual(["Second"]);
    expect(body.meta).toEqual({ page: 1, pageSize: 1, total: 2 });
    const second = await run("GET", "/careers/interests?pageSize=1&page=2");
    expect(second.json<{ data: Array<{ openingTitle: string }> }>().data[0]?.openingTitle).toBe(
      "Sales Executive",
    );

    const csv = await run("GET", "/careers/interests/export.csv");
    expect(csv.statusCode).toBe(200);
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.headers["content-disposition"]).toContain("career-interests.csv");
    expect(csv.body).toContain("'=HYPERLINK(");
    expect(csv.body).toContain('"Hello, ""world""\nline"');
    expect(csv.body.split("\r\n").length).toBeGreaterThanOrEqual(3);
    const open = await run("GET", `/careers/openings/${o.id}`);
    expect(open.json<{ data: Opening }>().data.interestCount).toBe(1);
  });
});
