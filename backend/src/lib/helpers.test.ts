import { describe, expect, it, vi } from "vitest";
import {
  MAX_CLOCK_SKEW_MS,
  MIN_FILL_MS,
  escapeHtml,
  fingerprint,
  looksLikeBot,
  stableStringify,
} from "./antispam.js";
import { ResponseCache, etagMatches, weakEtag } from "./cache.js";
import { csvCell, toCsv } from "./csv.js";
import { diffFields } from "./diff.js";
import { fakeId, slugify } from "./ids.js";
import {
  MAX_PASSWORD_LENGTH,
  assertStrongPassword,
  hashPassword,
  passwordProblem,
  verifyPassword,
} from "./password.js";
import { isRecordMissing, isUniqueViolation } from "./prisma-errors.js";
import { assertSameIds } from "./reorder.js";
import { sanitizeMarkdown, sanitizeText } from "./sanitize.js";

describe("csv", () => {
  it("prefixes formula starters with a quote", () => {
    for (const v of ["=1+1", "+91 99", "-5", "@SUM(A1)", "\tTAB", "\rCR"]) {
      expect(csvCell(v).replace(/^"/, "")).toMatch(/^'/);
    }
    expect(csvCell("normal")).toBe("normal");
    expect(csvCell("a-b")).toBe("a-b");
  });
  it("quotes commas, quotes and newlines and handles null/boolean/number", () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(true)).toBe("true");
    expect(csvCell(42)).toBe("42");
    expect(csvCell({ a: 1 })).toBe('"{""a"":1}"');
  });
  it("builds a BOM-prefixed CRLF document", () => {
    expect(toCsv(["a", "b"], [[1, "x,y"]])).toBe('\uFEFFa,b\r\n1,"x,y"\r\n');
  });
});

describe("password policy", () => {
  it("enforces length and character mix", () => {
    expect(passwordProblem("short1A!")).toMatch(/at least 12/);
    expect(passwordProblem("alllowercaseletters")).toMatch(/at least two/);
    expect(passwordProblem("UPPERCASEONLYHERE")).toMatch(/at least two/);
    expect(passwordProblem("1234567890123")).toMatch(/at least two/);
    expect(passwordProblem("!!!!!!!!!!!!!!")).toMatch(/at least two/);
    expect(passwordProblem("x".repeat(MAX_PASSWORD_LENGTH + 1))).toMatch(/at most/);
    expect(passwordProblem("lowercase-and-symbols")).toBeNull();
    expect(passwordProblem("Abcdefghijk1")).toBeNull();
  });
  it("assertStrongPassword throws a validation error", () => {
    expect(() => assertStrongPassword("weak")).toThrowError(/at least 12/);
    expect(() => assertStrongPassword("Strong-Password-1")).not.toThrow();
  });
  it("hashes with salted PBKDF2-SHA256 and verifies; garbage hashes do not throw", async () => {
    const hash = await hashPassword("Strong-Password-1");
    expect(hash).toMatch(/^pbkdf2-sha256\$25000\$[A-Za-z0-9+/]{22}==\$[A-Za-z0-9+/]{43}=$/);
    expect(await hashPassword("Strong-Password-1")).not.toBe(hash);
    expect(await verifyPassword(hash, "Strong-Password-1")).toBe(true);
    expect(await verifyPassword(hash, "wrong")).toBe(false);
    expect(await verifyPassword("garbage", "x")).toBe(false);
    expect(await verifyPassword("$argon2id$v=19$m=19456,t=2,p=1$abc$def", "x")).toBe(false);
  });
  it("verifies hashes made with another iteration count and rejects tampered ones", async () => {
    const stronger = await hashPassword("Strong-Password-1", 50_000);
    expect(stronger).toMatch(/^pbkdf2-sha256\$50000\$/);
    expect(await verifyPassword(stronger, "Strong-Password-1")).toBe(true);
    const [p, , salt, h] = stronger.split("$");
    expect(await verifyPassword(`${p}$25000$${salt}$${h}`, "Strong-Password-1")).toBe(false);
    expect(await verifyPassword(`${p}$999999999$${salt}$${h}`, "Strong-Password-1")).toBe(false);
    expect(await verifyPassword(`${p}$0$${salt}$${h}`, "Strong-Password-1")).toBe(false);
    expect(await verifyPassword(`${p}$50000$${salt}$AAAA`, "Strong-Password-1")).toBe(false);
    expect(await verifyPassword(`${stronger}$extra`, "Strong-Password-1")).toBe(false);
  });
});

describe("cache", () => {
  it("weak ETags are stable per body and differ across bodies", () => {
    expect(weakEtag({ a: 1 })).toBe(weakEtag({ a: 1 }));
    expect(weakEtag({ a: 1 })).not.toBe(weakEtag({ a: 2 }));
    expect(weakEtag({ a: 1 })).toMatch(/^W\//);
  });
  it("matches If-None-Match per RFC 7232 weak comparison", () => {
    const etag = weakEtag("x");
    expect(etagMatches(undefined, etag)).toBe(false);
    expect(etagMatches(etag, etag)).toBe(true);
    expect(etagMatches(etag.replace("W/", ""), etag)).toBe(true);
    expect(etagMatches(`"a", ${etag}`, etag)).toBe(true);
    expect(etagMatches("*", etag)).toBe(true);
    expect(etagMatches('"nope"', etag)).toBe(false);
  });
  it("loads once, serves from cache, and clears", async () => {
    const cache = new ResponseCache({ max: 2 });
    let loads = 0;
    const load = async () => ({ n: (loads += 1) });
    const a = await cache.getOrLoad("k", load);
    const b = await cache.getOrLoad("k", load);
    expect(a).toBe(b);
    expect(loads).toBe(1);
    expect(cache.size).toBe(1);
    cache.clear();
    expect(cache.size).toBe(0);
    await cache.getOrLoad("k", load);
    expect(loads).toBe(2);
    await cache.getOrLoad("k2", load);
    await cache.getOrLoad("k3", load);
    expect(cache.size).toBe(2); // LRU evicted the oldest
  });
  it("does not cache a failed load", async () => {
    const cache = new ResponseCache();
    await expect(
      cache.getOrLoad("bad", async () => Promise.reject(new Error("x"))),
    ).rejects.toThrow();
    expect(cache.size).toBe(0);
  });
});

describe("antispam", () => {
  const now = new Date("2026-01-15T10:00:00Z");
  it("flags honeypots and fast submissions, not slow or skewed ones", () => {
    const base = { website: "", startedAt: now.getTime() - 10_000 };
    expect(looksLikeBot(base, now)).toBe(false);
    expect(looksLikeBot({ ...base, website: "x" }, now)).toBe(true);
    expect(looksLikeBot({ ...base, startedAt: now.getTime() - (MIN_FILL_MS - 1) }, now)).toBe(true);
    expect(looksLikeBot({ ...base, startedAt: now.getTime() - MIN_FILL_MS }, now)).toBe(false);
    expect(looksLikeBot({ ...base, startedAt: now.getTime() + 1000 }, now)).toBe(true);
    expect(looksLikeBot({ ...base, startedAt: now.getTime() + MAX_CLOCK_SKEW_MS + 1 }, now)).toBe(
      false,
    );
  });
  it("stableStringify sorts keys and fingerprint is order-insensitive", () => {
    expect(stableStringify({ b: 1, a: [2, { d: 1, c: undefined }] })).toBe(
      '{"a":[2,{"d":1}],"b":1}',
    );
    expect(stableStringify(undefined)).toBe("null");
    expect(fingerprint({ a: 1, b: 2 })).toBe(fingerprint({ b: 2, a: 1 }));
    expect(fingerprint({ a: 1 })).not.toBe(fingerprint({ a: 2 }));
  });
  it("escapes HTML", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
  });
});

describe("misc helpers", () => {
  it("diffFields reports changed keys only", () => {
    expect(diffFields({ a: 1, b: [1], c: "x" }, { a: 2, b: [1], c: "x" }, ["a", "b", "c"])).toEqual(
      { a: { from: 1, to: 2 } },
    );
  });
  it("slugify normalises text", () => {
    expect(slugify("Beauty & Personal Care!")).toBe("beauty-and-personal-care");
    expect(slugify("  Café   Crème ")).toBe("cafe-creme");
    expect(slugify("!!!")).toBe("");
  });
  it("fakeId looks like a cuid", () => {
    expect(fakeId()).toMatch(/^c[a-f0-9]{24}$/);
    expect(fakeId()).not.toBe(fakeId());
  });
  it("detects Prisma error codes", () => {
    expect(isUniqueViolation({ code: "P2002" })).toBe(true);
    expect(isUniqueViolation({ code: "P2025" })).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
    expect(isRecordMissing({ code: "P2025" })).toBe(true);
    expect(isRecordMissing("x")).toBe(false);
  });
  it("assertSameIds requires the exact set", () => {
    expect(() => assertSameIds(["a", "b"], ["b", "a"])).not.toThrow();
    expect(() => assertSameIds(["a"], ["a", "b"])).toThrowError(/every existing/);
    expect(() => assertSameIds(["a", "a"], ["a", "b"])).toThrow();
    expect(() => assertSameIds(["a", "c"], ["a", "b"])).toThrow();
  });
});

describe("sanitize (security paths)", () => {
  const payloads = [
    "<script>alert(1)</script>",
    "<img src=x onerror=alert(1)>",
    "<svg/onload=alert(1)>",
    '<a href="javascript:alert(1)">x</a>',
    "<iframe src=//evil></iframe>",
    "<style>*{display:none}</style>",
    "<<script>script>alert(1)<</script>/script>",
    "<scr<script>ipt>alert(1)</scr</script>ipt>",
  ];
  it("sanitizeText leaves no tag that could execute", () => {
    for (const p of payloads) {
      const out = sanitizeText(`before ${p} after`);
      expect(out, p).not.toMatch(/<\s*(script|img|svg|iframe|style|a)\b/i);
      expect(out).not.toMatch(/on\w+\s*=\s*[^&]*>/i);
      expect(out).toContain("before");
    }
  });
  it("sanitizeMarkdown keeps Markdown but removes raw HTML", () => {
    for (const p of payloads) {
      expect(sanitizeMarkdown(`# T\n\n${p}\n\n- **b**`), p).not.toMatch(
        /<\s*(script|img|svg|iframe|style|a)\b/i,
      );
    }
    expect(sanitizeMarkdown("# T\n\n- **b**\n\n> quote")).toBe("# T\n\n- **b**\n\n> quote");
  });
});

describe("verifyPassword when WebCrypto refuses", () => {
  it("answers false instead of throwing (e.g. Workers cap PBKDF2 at 100,000 rounds)", async () => {
    const stored = await hashPassword("Correct-Horse-Battery-9");
    const spy = vi
      .spyOn(crypto.subtle, "deriveBits")
      .mockRejectedValueOnce(new DOMException("iteration count too high", "NotSupportedError"));
    try {
      expect(await verifyPassword(stored, "Correct-Horse-Battery-9")).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });
});
