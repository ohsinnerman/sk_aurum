import { afterEach, describe, expect, it, vi } from "vitest";
import { REDACT_PATHS } from "../../src/lib/logger.js";
import Fastify from "./fastify.js";

describe("fastify-lite logger", () => {
  afterEach(() => vi.restoreAllMocks());

  it("censors every key named in the app's pino redact paths, at any depth", () => {
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation((l: string) => void lines.push(l));
    const app = Fastify({ logger: { level: "info", redact: { paths: REDACT_PATHS } } });
    app.log.child({ reqId: "r1" }).info(
      {
        email: "a@example.com",
        user: { email: "b@example.com", passwordHash: "x", name: "Asha" },
        req: { headers: { cookie: "ska_at=1", "x-csrf-token": "t", accept: "*/*" } },
        list: [{ token: "secret" }],
      },
      "hello",
    );
    expect(lines).toHaveLength(1);
    const line = JSON.parse(lines[0]) as Record<string, unknown>;
    expect(line).toMatchObject({
      level: "info",
      reqId: "r1",
      msg: "hello",
      email: "[REDACTED]",
      user: { email: "[REDACTED]", passwordHash: "[REDACTED]", name: "Asha" },
      req: { headers: { cookie: "[REDACTED]", "x-csrf-token": "[REDACTED]", accept: "*/*" } },
      list: [{ token: "[REDACTED]" }],
    });
    expect(lines[0]).not.toContain("example.com");
  });
});
