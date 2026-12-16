import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MIN_FILL_MS } from "../../lib/antispam.js";
import { hashIp } from "../../lib/hash.js";
import { MemoryMailer } from "../../lib/mailer/memory.js";
import {
  createTestApp,
  errBody,
  seedTestData,
  TEST_NOW,
  type TestApp,
} from "../../test-utils/app.js";
import { adminRequest, signIn, type Session } from "../../test-utils/auth.js";

const NOW_MS = Date.parse(TEST_NOW);
const URL = "/api/v1/enquiries";

const valid = (over: Record<string, unknown> = {}) => ({
  name: "Asha Rao",
  email: "Asha@Example.com",
  phone: "+91 98765 43210",
  categorySlug: "electronics",
  message: "I would like to know more about your electronics range.",
  consentAck: true,
  website: "",
  startedAt: NOW_MS - 10_000,
  ...over,
});

describe("POST /enquiries", () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await createTestApp();
    await seedTestData(t.prisma);
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await t.close();
  });

  const post = (body: unknown, headers: Record<string, string> = {}, remoteAddress?: string) =>
    t.app.inject({ method: "POST", url: URL, payload: body as object, headers, remoteAddress });

  it("stores the enquiry, hashes the IP and notifies the owner and the sender", async () => {
    const res = await post(
      valid(),
      { "user-agent": "Mozilla/5.0 <script>x</script> Test" },
      "203.0.113.9",
    );
    expect(res.statusCode).toBe(201);
    const body = res.json<{ data: { id: string; status: string } }>();
    expect(body.data.status).toBe("received");

    const row = await t.prisma.enquiry.findUniqueOrThrow({ where: { id: body.data.id } });
    expect(row).toMatchObject({
      name: "Asha Rao",
      email: "asha@example.com",
      phone: "+91 98765 43210",
      source: "FORM",
      status: "NEW",
      consentAck: true,
      emailFailed: false,
      emailAttempts: 1,
      ipHash: hashIp("203.0.113.9", t.env.IP_HASH_SALT),
    });
    expect(row.ipHash).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(row)).not.toContain("203.0.113.9");
    expect(row.userAgent).toBe("Mozilla/5.0 Test");
    const cat = await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } });
    expect(row.categoryId).toBe(cat.id);

    expect(t.mailer.sent).toHaveLength(2);
    // Owner and acknowledgement are sent concurrently: find them by recipient.
    const owner = t.mailer.sent.find((m) => m.to !== "asha@example.com");
    const ack = t.mailer.sent.find((m) => m.to === "asha@example.com");
    expect(owner?.to).toBe("sumanthsumanth29060@gmail.com");
    expect(owner?.subject).toBe("New enquiry from Asha Rao");
    expect(owner?.text).toContain("Category: Electronics");
    expect(owner?.text).toContain("I would like to know more");
    expect(owner?.html).toContain("<table");
    expect(ack?.to).toBe("asha@example.com");
    expect(ack?.text).toContain("Dear Asha Rao");
  });

  it("uses the SiteSetting email, then OWNER_NOTIFY_EMAIL when there is none", async () => {
    await t.prisma.siteSetting.update({
      where: { id: "singleton" },
      data: { email: "owner@brand.example" },
    });
    await post(valid({ consentAck: false }));
    expect(t.mailer.sent.map((m) => m.to)).toEqual(["owner@brand.example"]);

    await t.prisma.siteSetting.delete({ where: { id: "singleton" } });
    t.mailer.clear();
    await post(valid({ consentAck: false }), {}, "203.0.113.10");
    expect(t.mailer.sent.map((m) => m.to)).toEqual(["sumanthsumanth29060@gmail.com"]);
  });

  it("sends no acknowledgement without consent", async () => {
    await post(valid({ consentAck: false }));
    expect(t.mailer.sent).toHaveLength(1);
  });

  it("strips HTML from stored text and escapes values in the HTML email", async () => {
    const res = await post(
      valid({
        name: "Eve <img src=x onerror=alert(1)>Mallory",
        message:
          "Hello <script>alert('xss')</script> there,\n\n<b>bold</b> &amp; 'quotes' \"double\" <3 this",
      }),
    );
    expect(res.statusCode).toBe(201);
    const row = await t.prisma.enquiry.findFirstOrThrow();
    expect(row.name).toBe("Eve Mallory");
    expect(row.message).not.toMatch(/<script|<b>|onerror/i);
    expect(row.message).toContain("Hello");
    const html = t.mailer.sent[0]?.html ?? "";
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).toContain("&quot;double&quot;");
    expect(html).toContain("&#39;quotes&#39;");
  });

  it("stores injection-looking text verbatim as plain data", async () => {
    const sql = "Robert'); DROP TABLE \"Enquiry\";-- ' OR '1'='1";
    const res = await post(valid({ name: "Bobby Tables", message: `${sql} please call me` }));
    expect(res.statusCode).toBe(201);
    const row = await t.prisma.enquiry.findFirstOrThrow();
    expect(row.message).toContain(sql);
    expect(await t.prisma.enquiry.count()).toBe(1);
  });

  it("validates every field with 400 VALIDATION_ERROR", async () => {
    const cases: Array<Record<string, unknown>> = [
      { name: "A" },
      { name: "x".repeat(101) },
      { email: "not-an-email" },
      { email: `${"a".repeat(250)}@example.com` },
      { phone: "abc" },
      { phone: "123" },
      { message: "short" },
      { message: "x".repeat(2001) },
      { consentAck: "yes" },
      { startedAt: -1 },
      { startedAt: 1.5 },
      { website: 5 },
      { categorySlug: "" },
    ];
    let ipSeed = 0;
    for (const over of cases) {
      // A new IP per request keeps the 5/hour limit out of the way.
      const res = await post(valid(over), {}, `192.0.2.${(ipSeed += 1)}`);
      expect(res.statusCode, JSON.stringify(over).slice(0, 40)).toBe(400);
      expect(errBody(res).error.code).toBe("VALIDATION_ERROR");
    }
    const missing = valid() as Record<string, unknown>;
    delete missing.message;
    expect((await post(missing, {}, "192.0.2.200")).statusCode).toBe(400);
    expect(
      (await post("{not json", { "content-type": "application/json" }, "192.0.2.201")).statusCode,
    ).toBe(400);
    expect((await post("plain text", {}, "192.0.2.202")).statusCode).toBe(415);
    expect(await t.prisma.enquiry.count()).toBe(0);
  });

  it("rejects text that is empty after sanitising", async () => {
    const res = await post(valid({ name: "<b></b>", message: "<i></i><b></b><u></u>" }));
    expect(res.statusCode).toBe(400);
    const fields = (errBody(res).error.details as Array<{ field: string }>).map((d) => d.field);
    expect(fields.sort()).toEqual(["message", "name"]);
  });

  it("400s an unknown or unpublished categorySlug on that field", async () => {
    const unknown = await post(valid({ categorySlug: "does-not-exist" }));
    expect(unknown.statusCode).toBe(400);
    expect(errBody(unknown).error.details).toEqual([
      { field: "categorySlug", message: "Unknown category" },
    ]);
    await t.prisma.category.update({
      where: { slug: "electronics" },
      data: { isPublished: false },
    });
    expect((await post(valid(), {}, "203.0.113.2")).statusCode).toBe(400);
    expect(await t.prisma.enquiry.count()).toBe(0);
  });

  it("accepts a submission without phone and category", async () => {
    const body = valid() as Record<string, unknown>;
    delete body.phone;
    delete body.categorySlug;
    expect((await post(body)).statusCode).toBe(201);
    const row = await t.prisma.enquiry.findFirstOrThrow();
    expect(row.phone).toBeNull();
    expect(row.categoryId).toBeNull();
  });

  describe("bot traps", () => {
    it("silently discards a filled honeypot with a normal-looking 201", async () => {
      const res = await post(valid({ website: "http://spam.example" }));
      expect(res.statusCode).toBe(201);
      expect(res.json<{ data: { id: string; status: string } }>().data).toMatchObject({
        status: "received",
      });
      expect(res.json<{ data: { id: string } }>().data.id).toMatch(/^c[a-f0-9]{24}$/);
      expect(await t.prisma.enquiry.count()).toBe(0);
      expect(await t.prisma.idempotencyRecord.count()).toBe(0);
      expect(t.mailer.sent).toHaveLength(0);
    });

    it("silently discards submissions faster than 3 seconds", async () => {
      for (const startedAt of [NOW_MS, NOW_MS - 1000, NOW_MS - (MIN_FILL_MS - 1)]) {
        const res = await post(valid({ startedAt }), {}, `198.51.100.${(startedAt % 200) + 1}`);
        expect(res.statusCode).toBe(201);
      }
      expect(await t.prisma.enquiry.count()).toBe(0);
      expect(t.mailer.sent).toHaveLength(0);
      const ok = await post(valid({ startedAt: NOW_MS - MIN_FILL_MS }), {}, "198.51.100.250");
      expect(ok.statusCode).toBe(201);
      expect(await t.prisma.enquiry.count()).toBe(1);
    });

    it("does not penalise a client clock far ahead of the server", async () => {
      const res = await post(valid({ startedAt: NOW_MS + 3_600_000 }));
      expect(res.statusCode).toBe(201);
      expect(await t.prisma.enquiry.count()).toBe(1);
    });
  });

  describe("idempotency", () => {
    const key = "idem-key-0001";

    it("replays the original response and creates one enquiry", async () => {
      const first = await post(valid(), { "idempotency-key": key });
      const second = await post(valid(), { "idempotency-key": key });
      expect(first.statusCode).toBe(201);
      expect(second.statusCode).toBe(201);
      expect(second.json()).toEqual(first.json());
      expect(await t.prisma.enquiry.count()).toBe(1);
      expect(t.mailer.sent).toHaveLength(2); // one owner + one ack, not doubled
      const rec = await t.prisma.idempotencyRecord.findUniqueOrThrow({ where: { key } });
      expect(rec.scope).toBe("enquiry");
    });

    it("409s when the key is reused with a different body", async () => {
      await post(valid(), { "idempotency-key": key });
      const res = await post(valid({ message: "A completely different message body." }), {
        "idempotency-key": key,
      });
      expect(res.statusCode).toBe(409);
      expect(errBody(res).error.code).toBe("CONFLICT");
      expect(await t.prisma.enquiry.count()).toBe(1);
    });

    it("409s a key recorded under another scope", async () => {
      await t.prisma.idempotencyRecord.create({
        data: { key, scope: "other", responseJson: {}, createdAt: new Date(NOW_MS - 1000) },
      });
      expect((await post(valid(), { "idempotency-key": key })).statusCode).toBe(409);
    });

    it("treats reordered JSON keys as the same body", async () => {
      const body = valid();
      await post(body, { "idempotency-key": key });
      const reordered = Object.fromEntries(Object.entries(body).reverse());
      const res = await post(reordered, { "idempotency-key": key });
      expect(res.statusCode).toBe(201);
      expect(await t.prisma.enquiry.count()).toBe(1);
    });

    it("forgets keys after 24 hours", async () => {
      await post(valid(), { "idempotency-key": key });
      await t.prisma.idempotencyRecord.update({
        where: { key },
        data: { createdAt: new Date(NOW_MS - 25 * 3_600_000) },
      });
      const res = await post(valid(), { "idempotency-key": key });
      expect(res.statusCode).toBe(201);
      expect(await t.prisma.enquiry.count()).toBe(2);
      const rec = await t.prisma.idempotencyRecord.findUniqueOrThrow({ where: { key } });
      expect(rec.createdAt.getTime()).toBeGreaterThan(NOW_MS - 1000);
    });

    it("keeps concurrent requests with the same key to one enquiry", async () => {
      const results = await Promise.all([
        post(valid(), { "idempotency-key": key }),
        post(valid(), { "idempotency-key": key }),
        post(valid(), { "idempotency-key": key }),
      ]);
      expect(results.map((r) => r.statusCode)).toEqual([201, 201, 201]);
      const ids = new Set(results.map((r) => r.json<{ data: { id: string } }>().data.id));
      expect(ids.size).toBe(1);
      expect(await t.prisma.enquiry.count()).toBe(1);
    });

    it("rejects keys outside 8-128 characters", async () => {
      expect((await post(valid(), { "idempotency-key": "short" })).statusCode).toBe(400);
      expect((await post(valid(), { "idempotency-key": "k".repeat(129) })).statusCode).toBe(400);
      expect(await t.prisma.enquiry.count()).toBe(0);
    });

    it("does not store a record for discarded spam", async () => {
      await post(valid({ website: "spam" }), { "idempotency-key": key });
      expect(await t.prisma.idempotencyRecord.count()).toBe(0);
    });
  });

  it("rate limits to 5 per hour per IP (429 on the 6th)", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1) statuses.push((await post(valid())).statusCode);
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
    const limited = await post(valid());
    expect(errBody(limited).error.code).toBe("RATE_LIMITED");
    expect(limited.headers["retry-after"]).toBeTruthy();
    expect((await post(valid(), {}, "203.0.113.77")).statusCode).toBe(201);
    expect(await t.prisma.enquiry.count()).toBe(6);
  });

  describe("mail resilience", () => {
    it("keeps the enquiry and flags emailFailed when the mailer throws", async () => {
      t.mailer.setFailing(true);
      const res = await post(valid());
      expect(res.statusCode).toBe(201);
      const row = await t.prisma.enquiry.findFirstOrThrow();
      expect(row).toMatchObject({
        emailFailed: true,
        emailAttempts: 1,
        message: expect.stringContaining("electronics") as string,
      });
      expect(res.body).not.toContain("mail provider down");
    });

    it("an acknowledgement failure does not mark the enquiry as failed", async () => {
      const original = t.mailer.send.bind(t.mailer);
      vi.spyOn(t.mailer, "send").mockImplementation(async (m) => {
        if (m.to === "asha@example.com") throw new Error("ack bounced");
        await original(m);
      });
      expect((await post(valid())).statusCode).toBe(201);
      expect(await t.prisma.enquiry.findFirstOrThrow()).toMatchObject({
        emailFailed: false,
        emailAttempts: 1,
      });
    });

    it("still answers 201 when recording the mail attempt itself fails", async () => {
      vi.spyOn(t.prisma.enquiry, "update").mockRejectedValue(new Error("db hiccup"));
      expect((await post(valid())).statusCode).toBe(201);
      expect(t.mailer.sent.length).toBeGreaterThan(0);
    });

    it("does not wait more than a few seconds for a hanging mail provider", async () => {
      let release: () => void = () => undefined;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const slow = new MemoryMailer();
      vi.spyOn(slow, "send").mockImplementation(() => gate);
      await t.close();
      t = await createTestApp({ mailer: slow });
      await seedTestData(t.prisma);
      const started = Date.now();
      const res = await post(valid({ consentAck: false }));
      const took = Date.now() - started;
      expect(res.statusCode).toBe(201);
      expect(took).toBeGreaterThanOrEqual(2500);
      expect(took).toBeLessThan(6000);
      expect(await t.prisma.enquiry.count()).toBe(1);

      // Delivery carries on in the background and records the attempt when it finishes.
      release();
      await t.app.close();
      const row = await t.prisma.enquiry.findFirstOrThrow();
      expect(row).toMatchObject({ emailFailed: false, emailAttempts: 1 });
      t = { ...t, close: async () => undefined };
    }, 15_000);
  });
});

describe("POST /enquiries behind a proxy (TRUST_PROXY=1)", () => {
  let t: TestApp;
  beforeEach(async () => {
    t = await createTestApp({ env: { TRUST_PROXY: "1" } });
    await seedTestData(t.prisma);
  });
  afterEach(async () => {
    await t.close();
  });

  const postFrom = (forwardedFor: string) =>
    t.app.inject({
      method: "POST",
      url: URL,
      payload: valid(),
      headers: { "x-forwarded-for": forwardedFor },
    });

  it("counts by the proxy-appended entry, so a spoofed left-most entry gains nothing", async () => {
    const statuses: number[] = [];
    for (let i = 1; i <= 6; i += 1) {
      statuses.push((await postFrom(`6.6.6.${i}, 203.0.113.7`)).statusCode);
    }
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
    expect(errBody(await postFrom("6.6.6.99, 203.0.113.7")).error.code).toBe("RATE_LIMITED");
    expect((await postFrom("6.6.6.1, 203.0.113.8")).statusCode).toBe(201);
  });
});

describe("enquiries admin", () => {
  let t: TestApp;
  let owner: Session;
  let editor: Session;
  let run: ReturnType<typeof adminRequest>;
  beforeEach(async () => {
    t = await createTestApp();
    await seedTestData(t.prisma);
    owner = await signIn(t);
    editor = await signIn(t, { role: "EDITOR", email: "ed@example.com" });
    run = adminRequest(t, editor);
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await t.close();
  });

  const make = (over: Record<string, unknown> = {}) =>
    t.prisma.enquiry.create({
      data: {
        name: "Test Person",
        email: "person@example.com",
        message: "A long enough message",
        ...over,
      } as never,
    });

  interface E {
    id: string;
    name: string;
    status: string;
    categoryName: string | null;
  }

  it("requires authentication and CSRF on writes", async () => {
    expect((await t.app.inject({ method: "GET", url: "/api/v1/admin/enquiries" })).statusCode).toBe(
      401,
    );
    const e = await make();
    const noCsrf = await t.app.inject({
      method: "PATCH",
      url: `/api/v1/admin/enquiries/${e.id}`,
      headers: { cookie: editor.cookieHeader() },
      payload: { status: "READ" },
    });
    expect(noCsrf.statusCode).toBe(403);
    expect(
      (await t.app.inject({ method: "GET", url: "/api/v1/admin/enquiries/export.csv" })).statusCode,
    ).toBe(401);
  });

  it("lists newest first with pagination, status filter and q search", async () => {
    const cat = await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } });
    for (let i = 1; i <= 5; i += 1) {
      await make({
        name: `Person ${i}`,
        email: `p${i}@example.com`,
        categoryId: i === 1 ? cat.id : null,
        status: i % 2 === 0 ? "READ" : "NEW",
        createdAt: new Date(NOW_MS - (10 - i) * 60_000),
      });
    }
    const page1 = await run("GET", "/enquiries?pageSize=2");
    const body1 = page1.json<{ data: E[]; meta: unknown }>();
    expect(body1.data.map((e) => e.name)).toEqual(["Person 5", "Person 4"]);
    expect(body1.meta).toEqual({ page: 1, pageSize: 2, total: 5 });
    const page3 = await run("GET", "/enquiries?pageSize=2&page=3");
    expect(page3.json<{ data: E[] }>().data.map((e) => e.name)).toEqual(["Person 1"]);
    expect(page3.json<{ data: E[] }>().data[0]?.categoryName).toBe("Electronics");
    expect((await run("GET", "/enquiries?pageSize=101")).statusCode).toBe(400);
    expect((await run("GET", "/enquiries?page=0")).statusCode).toBe(400);

    const read = await run("GET", "/enquiries?status=READ");
    expect(read.json<{ data: E[] }>().data.map((e) => e.name)).toEqual(["Person 4", "Person 2"]);
    expect((await run("GET", "/enquiries?status=BOGUS")).statusCode).toBe(400);

    const byEmail = await run("GET", "/enquiries?q=P3@EXAMPLE");
    expect(byEmail.json<{ data: E[] }>().data.map((e) => e.name)).toEqual(["Person 3"]);
    const byName = await run("GET", "/enquiries?q=person%202");
    expect(byName.json<{ data: E[] }>().data).toHaveLength(1);
    const injection = await run(
      "GET",
      `/enquiries?q=${encodeURIComponent('\' OR 1=1; DROP TABLE "Enquiry"; --')}`,
    );
    expect(injection.statusCode).toBe(200);
    expect(injection.json<{ data: E[] }>().data).toEqual([]);
    expect(await t.prisma.enquiry.count()).toBe(5);
  });

  it("changes status, audits it and handles bad input", async () => {
    const e = await make();
    const res = await run("PATCH", `/enquiries/${e.id}`, { status: "REPLIED" });
    expect(res.statusCode).toBe(200);
    expect(res.json<{ data: E }>().data.status).toBe("REPLIED");
    const audit = await t.prisma.auditLog.findFirstOrThrow({ where: { action: "enquiry.status" } });
    expect(audit.diff).toEqual({ status: { from: "NEW", to: "REPLIED" } });
    expect((await run("PATCH", `/enquiries/${e.id}`, { status: "DONE" })).statusCode).toBe(400);
    expect((await run("PATCH", "/enquiries/missing", { status: "READ" })).statusCode).toBe(404);
  });

  describe("CSV export", () => {
    it("escapes cells and neutralises spreadsheet formulas", async () => {
      await make({
        name: "=cmd|' /C calc'!A0",
        email: "@evil@example.com",
        phone: "+91 98765 43210",
        message: 'Line one, with comma\nand "quotes"\r\n-2+3',
      });
      await make({
        name: "Normal Name",
        email: "ok@example.com",
        message: "Fine message here",
        createdAt: new Date(NOW_MS - 1000),
      });
      const res = await run("GET", "/enquiries/export.csv");
      expect(res.statusCode).toBe(200);
      expect(res.headers["content-type"]).toContain("text/csv");
      expect(res.headers["content-disposition"]).toContain('attachment; filename="enquiries.csv"');
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(
        res.body.startsWith(
          "\uFEFFid,createdAt,name,email,phone,category,message,status,source,consentAck,emailFailed\r\n",
        ),
      ).toBe(true);
      expect(res.body).toContain(",'=cmd|' /C calc'!A0,");
      expect(res.body).toContain(",'@evil@example.com,");
      expect(res.body).toContain(",'+91 98765 43210,");
      expect(res.body).toContain('"Line one, with comma\nand ""quotes""\r\n-2+3"');
      expect(res.body).not.toMatch(/(^|,)=cmd/m);
      expect(res.body.indexOf("Normal Name")).toBeGreaterThan(-1);
    });

    it("applies the status filter and q", async () => {
      await make({ name: "Alpha One", status: "ARCHIVED" });
      await make({ name: "Beta Two" });
      const res = await run("GET", "/enquiries/export.csv?status=ARCHIVED&q=alpha");
      expect(res.body).toContain("Alpha One");
      expect(res.body).not.toContain("Beta Two");
    });
  });

  describe("delete by email (privacy request)", () => {
    it("is OWNER only", async () => {
      await make();
      const res = await adminRequest(t, editor)("DELETE", "/enquiries/by-email", {
        email: "person@example.com",
      });
      expect(res.statusCode).toBe(403);
      expect(await t.prisma.enquiry.count()).toBe(1);
    });

    it("removes enquiries and career interests for that email, case-insensitively", async () => {
      await make({ email: "Person@Example.com" });
      await make({ email: "person@example.com" });
      await make({ email: "someone.else@example.com" });
      await t.prisma.careerInterest.create({
        data: {
          name: "P",
          email: "PERSON@example.com",
          roleInterest: "Sales",
          message: "A long message here",
        },
      });
      await t.prisma.careerInterest.create({
        data: {
          name: "Q",
          email: "q@example.com",
          roleInterest: "Sales",
          message: "A long message here",
        },
      });
      const res = await adminRequest(t, owner)("DELETE", "/enquiries/by-email", {
        email: " Person@example.com ",
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ data: { enquiriesDeleted: 2, careerInterestsDeleted: 1 } });
      expect(await t.prisma.enquiry.count()).toBe(1);
      expect(await t.prisma.careerInterest.count()).toBe(1);
      const audit = await t.prisma.auditLog.findFirstOrThrow({
        where: { action: "privacy.delete-by-email" },
      });
      expect(JSON.stringify(audit)).not.toContain("person@example.com");
      expect(audit.diff).toEqual({ enquiriesDeleted: 2, careerInterestsDeleted: 1 });
    });

    it("validates the email and reports zero when nothing matches", async () => {
      expect(
        (await adminRequest(t, owner)("DELETE", "/enquiries/by-email", { email: "nope" }))
          .statusCode,
      ).toBe(400);
      const none = await adminRequest(t, owner)("DELETE", "/enquiries/by-email", {
        email: "ghost@example.com",
      });
      expect(none.json()).toEqual({ data: { enquiriesDeleted: 0, careerInterestsDeleted: 0 } });
    });
  });

  describe("retry-email", () => {
    it("resends failed owner notifications and clears the flag", async () => {
      const failed = await make({ emailFailed: true, emailAttempts: 1 });
      await make({ emailFailed: false, emailAttempts: 1, name: "Delivered Already" });
      const res = await run("POST", "/enquiries/retry-email");
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ data: { attempted: 1, succeeded: 1, failed: 0 } });
      expect(t.mailer.sent).toHaveLength(1);
      expect(t.mailer.sent[0]?.text).toContain("Test Person");
      const row = await t.prisma.enquiry.findUniqueOrThrow({ where: { id: failed.id } });
      expect(row).toMatchObject({ emailFailed: false, emailAttempts: 2 });
      expect(await t.prisma.auditLog.count({ where: { action: "enquiry.retry-email" } })).toBe(1);
    });

    it("keeps the flag and counts the attempt when the mailer is still down", async () => {
      const failed = await make({ emailFailed: true, emailAttempts: 1 });
      t.mailer.setFailing(true);
      const res = await run("POST", "/enquiries/retry-email");
      expect(res.json()).toEqual({ data: { attempted: 1, succeeded: 0, failed: 1 } });
      expect(await t.prisma.enquiry.findUniqueOrThrow({ where: { id: failed.id } })).toMatchObject({
        emailFailed: true,
        emailAttempts: 2,
      });
    });

    it("does nothing when there is nothing to retry", async () => {
      const res = await run("POST", "/enquiries/retry-email");
      expect(res.json()).toEqual({ data: { attempted: 0, succeeded: 0, failed: 0 } });
    });
  });
});
