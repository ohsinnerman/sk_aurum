import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createTestApp,
  errBody,
  seedTestData,
  TEST_NOW,
  type TestApp,
} from "../../test-utils/app.js";
import { adminRequest, signIn, type Session } from "../../test-utils/auth.js";
import { createPublishService } from "./publish.service.js";

interface Received {
  headers: IncomingMessage["headers"];
  body: string;
  method?: string;
}

async function startReceiver(
  status: number,
): Promise<{ server: Server; url: string; received: Received[] }> {
  const received: Received[] = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (c: Buffer) => (body += c.toString()));
    req.on("end", () => {
      received.push({ headers: req.headers, body, method: req.method });
      res.statusCode = status;
      res.end("{}");
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${port}/api/revalidate`, received };
}

describe("publish", () => {
  let t: TestApp | undefined;
  let server: Server | undefined;
  afterEach(async () => {
    vi.restoreAllMocks();
    await t?.close();
    await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
    server = undefined;
  });

  async function setup(url: string): Promise<{ s: Session; run: ReturnType<typeof adminRequest> }> {
    t = await createTestApp({ env: { FRONTEND_REVALIDATE_URL: url } });
    await seedTestData(t.prisma);
    const s = await signIn(t, { role: "EDITOR", email: "ed@example.com" });
    return { s, run: adminRequest(t, s) };
  }

  it("stamps lastPublishedAt, clears caches and calls the frontend webhook with the secret", async () => {
    const receiver = await startReceiver(200);
    server = receiver.server;
    const { run } = await setup(receiver.url);
    const before = await t!.app.inject({ method: "GET", url: "/api/v1/content" });
    expect(before.json<{ data: { publishedAt: null } }>().data.publishedAt).toBeNull();

    const res = await run("POST", "/publish");
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ data: { publishedAt: TEST_NOW, revalidated: true } });

    expect(receiver.received).toHaveLength(1);
    expect(receiver.received[0]?.method).toBe("POST");
    expect(receiver.received[0]?.headers["x-revalidate-secret"]).toBe(t!.env.REVALIDATE_SECRET);
    expect(receiver.received[0]?.headers["content-type"]).toContain("application/json");
    expect(JSON.parse(receiver.received[0]?.body ?? "{}")).toEqual({
      tags: ["content", "categories", "openings"],
    });

    const row = await t!.prisma.siteSetting.findUniqueOrThrow({ where: { id: "singleton" } });
    expect(row.lastPublishedAt?.toISOString()).toBe(TEST_NOW);
    const after = await t!.app.inject({ method: "GET", url: "/api/v1/content" });
    expect(after.json<{ data: { publishedAt: string } }>().data.publishedAt).toBe(TEST_NOW);
    expect(await t!.prisma.auditLog.count({ where: { action: "publish" } })).toBe(1);
  });

  it("reports (not throws) a frontend error response", async () => {
    const receiver = await startReceiver(500);
    server = receiver.server;
    const { run } = await setup(receiver.url);
    const res = await run("POST", "/publish");
    expect(res.statusCode).toBe(200);
    expect(res.json<{ data: { revalidated: boolean; error: string } }>().data).toMatchObject({
      revalidated: false,
      error: "Frontend responded with HTTP 500",
    });
  });

  it("reports an unreachable frontend without leaking the URL or secret", async () => {
    const { run } = await setup("http://127.0.0.1:1/api/revalidate");
    const res = await run("POST", "/publish");
    expect(res.statusCode).toBe(200);
    const data = res.json<{ data: { revalidated: boolean; error: string; publishedAt: string } }>()
      .data;
    expect(data).toMatchObject({
      revalidated: false,
      error: "Could not reach the frontend",
      publishedAt: TEST_NOW,
    });
    expect(res.body).not.toContain(t!.env.REVALIDATE_SECRET);
    expect(res.body).not.toContain("127.0.0.1");
  });

  it("requires auth and CSRF, and 503s when settings are missing", async () => {
    const { s } = await setup("http://127.0.0.1:1/x");
    expect((await t!.app.inject({ method: "POST", url: "/api/v1/admin/publish" })).statusCode).toBe(
      401,
    );
    const noCsrf = await t!.app.inject({
      method: "POST",
      url: "/api/v1/admin/publish",
      headers: { cookie: s.cookieHeader() },
    });
    expect(noCsrf.statusCode).toBe(403);
    await t!.prisma.siteSetting.delete({ where: { id: "singleton" } });
    const res = await adminRequest(t!, s)("POST", "/publish");
    expect(res.statusCode).toBe(503);
    expect(errBody(res).error.code).toBe("UNAVAILABLE");
  });
});

describe("publish service timeout", () => {
  it("reports a timeout from the 5 second abort signal", async () => {
    const t = await createTestApp();
    try {
      await seedTestData(t.prisma);
      const calls: Array<{ signal?: AbortSignal | null; redirect?: string }> = [];
      const fetchImpl = vi.fn(async (_url: unknown, init?: RequestInit) => {
        calls.push({ signal: init?.signal, redirect: init?.redirect });
        throw new DOMException("The operation timed out", "TimeoutError");
      }) as unknown as typeof fetch;
      const service = createPublishService({
        prisma: t.prisma,
        env: t.env,
        clock: t.clock,
        audit: { record: async () => undefined, list: vi.fn() },
        invalidate: () => undefined,
        log: { warn: vi.fn() },
        fetchImpl,
      });
      const res = await service.publish({ id: "u", email: "u@example.com" });
      expect(res).toMatchObject({
        revalidated: false,
        error: "Frontend did not respond within 5 seconds",
      });
      expect(calls[0]?.signal).toBeInstanceOf(AbortSignal);
      // "manual", not "error": Cloudflare Workers throw on redirect "error".
      expect(calls[0]?.redirect).toBe("manual");
    } finally {
      await t.close();
    }
  });
});

describe("publish service redirects", () => {
  it("does not follow a redirect from the frontend and reports it as a failure", async () => {
    const t = await createTestApp();
    try {
      await seedTestData(t.prisma);
      const fetchImpl = vi.fn(
        async () =>
          new Response(null, { status: 302, headers: { location: "https://evil.example/" } }),
      ) as unknown as typeof fetch;
      const service = createPublishService({
        prisma: t.prisma,
        env: t.env,
        clock: t.clock,
        audit: { record: async () => undefined, list: vi.fn() },
        invalidate: () => undefined,
        log: { warn: vi.fn() },
        fetchImpl,
      });
      const res = await service.publish({ id: "u", email: "u@example.com" });
      expect(res).toMatchObject({ revalidated: false, error: "Frontend responded with HTTP 302" });
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    } finally {
      await t.close();
    }
  });
});
