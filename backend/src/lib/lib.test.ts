import { describe, expect, it } from "vitest";
import { fixedClock, systemClock } from "./clock.js";
import {
  STATUS_BY_CODE,
  conflict,
  forbidden,
  notFound,
  payloadTooLarge,
  rateLimited,
  unauthenticated,
  unavailable,
  unsupportedMediaType,
  validationError,
} from "./errors.js";
import type { AppError } from "./errors.js";
import { hashIp, sha256Hex } from "./hash.js";
import { buildLoggerOptions } from "./logger.js";
import { dataEnvelope, ok, okList } from "./envelope.js";
import { z } from "zod";
import { Writable } from "node:stream";
import { pino } from "pino";

describe("hash", () => {
  it("is sha256(salt + ip) in hex", () => {
    expect(hashIp("1.2.3.4", "salt")).toBe(sha256Hex("salt1.2.3.4"));
    expect(hashIp("1.2.3.4", "salt")).toMatch(/^[a-f0-9]{64}$/);
  });
  it("depends on the salt and the ip", () => {
    expect(hashIp("1.2.3.4", "a")).not.toBe(hashIp("1.2.3.4", "b"));
    expect(hashIp("1.2.3.4", "a")).not.toBe(hashIp("1.2.3.5", "a"));
  });
});

describe("clock", () => {
  it("fixedClock returns the same instant as fresh Date objects", () => {
    const c = fixedClock("2026-01-01T00:00:00.000Z");
    expect(c().toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(c()).not.toBe(c());
    expect(fixedClock(new Date(5))().getTime()).toBe(5);
  });
  it("systemClock tracks real time", () => {
    expect(Math.abs(systemClock().getTime() - Date.now())).toBeLessThan(1000);
  });
});

describe("errors", () => {
  it("maps codes to statuses via helpers", () => {
    const cases: Array<[AppError, number]> = [
      [validationError(), 400],
      [unauthenticated(), 401],
      [forbidden(), 403],
      [notFound(), 404],
      [conflict("dup", { field: "slug" }), 409],
      [payloadTooLarge(), 413],
      [unsupportedMediaType(), 415],
      [rateLimited(), 429],
      [unavailable(), 503],
    ];
    for (const [err, status] of cases) {
      expect(err.status).toBe(status);
      expect(STATUS_BY_CODE[err.code]).toBe(status);
      expect(err).toBeInstanceOf(Error);
    }
    expect(conflict("dup", { field: "slug" }).details).toEqual({ field: "slug" });
  });
});

describe("envelope", () => {
  it("wraps data and lists", () => {
    expect(ok(1)).toEqual({ data: 1 });
    expect(okList([1], { page: 1, pageSize: 1, total: 1 }).meta.total).toBe(1);
    expect(dataEnvelope(z.string()).parse({ data: "x" })).toEqual({ data: "x" });
  });
});

describe("logger", () => {
  it("redacts secrets and personal fields", () => {
    const chunks: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _enc, cb) {
        chunks.push(chunk.toString());
        cb();
      },
    });
    const opts = buildLoggerOptions({ NODE_ENV: "production", LOG_LEVEL: "info" });
    const log = pino(opts as pino.LoggerOptions, stream);
    log.info(
      {
        password: "hunter2",
        email: "a@b.co",
        user: { email: "x@y.co", token: "tok-secret-value" },
        req: { headers: { authorization: "Bearer abc", cookie: "sid=1" } },
        res: { headers: { "set-cookie": "sid=1" } },
      },
      "hello",
    );
    const line = chunks.join("");
    for (const secret of [
      "hunter2",
      "a@b.co",
      "x@y.co",
      "tok-secret-value",
      "Bearer abc",
      "sid=1",
    ]) {
      expect(line).not.toContain(secret);
    }
    expect(line).toContain("[REDACTED]");
  });

  it("is silent in tests and pretty only in development", () => {
    expect(buildLoggerOptions({ NODE_ENV: "test", LOG_LEVEL: "info" })).toMatchObject({
      level: "silent",
    });
    expect(buildLoggerOptions({ NODE_ENV: "development", LOG_LEVEL: "info" })).toHaveProperty(
      "transport",
    );
    expect(buildLoggerOptions({ NODE_ENV: "production", LOG_LEVEL: "warn" })).not.toHaveProperty(
      "transport",
    );
  });
});
