import { describe, expect, it, vi } from "vitest";
import { isVercel, keepAlive } from "./background.js";

describe("keepAlive", () => {
  it("does nothing off Vercel", () => {
    const waitUntilFn = vi.fn();
    keepAlive(Promise.resolve(), { vercel: false, waitUntilFn });
    expect(waitUntilFn).not.toHaveBeenCalled();
  });

  it("hands the work to waitUntil on Vercel, swallowing its rejection", async () => {
    const waitUntilFn = vi.fn();
    keepAlive(Promise.reject(new Error("mail down")), { vercel: true, waitUntilFn });
    expect(waitUntilFn).toHaveBeenCalledTimes(1);
    await expect((waitUntilFn.mock.calls[0]?.[0] as Promise<unknown>) ?? null).resolves.toBe(
      undefined,
    );
  });

  it("never throws when waitUntil is unavailable", () => {
    const waitUntilFn = vi.fn(() => {
      throw new Error("no request context");
    });
    expect(() => keepAlive(Promise.resolve(), { vercel: true, waitUntilFn })).not.toThrow();
  });

  it("detects Vercel from the VERCEL variable", () => {
    expect(isVercel({ VERCEL: "1" })).toBe(true);
    expect(isVercel({})).toBe(false);
  });
});
