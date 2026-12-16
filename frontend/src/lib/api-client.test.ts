import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fallback,
  getCategories,
  getCategory,
  getContent,
  getOpenings,
  submitCareerInterest,
  submitEnquiry,
} from "./api-client";
import type { EnquiryInput } from "./schemas";

const enquiry: EnquiryInput = {
  name: "Asha",
  email: "asha@example.com",
  message: "Please share details about your refrigerators.",
  consentAck: true,
  website: "",
  startedAt: 1,
};

function json(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("fallback content shape", () => {
  it("has the contract shape", () => {
    expect(fallback.categories).toHaveLength(6);
    expect(fallback.categories.map((c) => c.sortOrder)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(fallback.categories.every((c) => c.id === `cat-${c.slug}` && c.iconKey === c.slug)).toBe(
      true,
    );
    expect(fallback.openings).toEqual([]);
    expect(fallback.content.settings.companySuffix).toBe("");
    expect(fallback.content.blocks["home.hero.headline"]).toBe(
      "Quality Products for Every Lifestyle",
    );
    expect(String(fallback.content.blocks["privacy.body"]).startsWith("> Draft only.")).toBe(true);
  });
});

describe("server fetchers fall back to bundled content", () => {
  it("when NEXT_PUBLIC_API_URL is unset (no network call)", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    expect(await getContent()).toEqual(fallback.content);
    expect((await getCategories()).map((c) => c.slug)).toHaveLength(6);
    expect(await getOpenings()).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("when fetch rejects", async () => {
    fetchMock.mockRejectedValue(new Error("boom"));
    expect(await getContent()).toEqual(fallback.content);
    const cats = await getCategories();
    expect(cats[0]).not.toHaveProperty("items");
    expect((await getCategory("electronics"))?.slug).toBe("electronics");
    expect(await getOpenings()).toEqual([]);
  });

  it("on a non-2xx response", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "INTERNAL" } }, { status: 500 }));
    expect(await getContent()).toEqual(fallback.content);
  });

  it("on a malformed body", async () => {
    fetchMock.mockResolvedValue(json({ nope: true }));
    expect(await getCategories()).toHaveLength(6);
  });
});

describe("server fetchers use the API when available", () => {
  it("requests the contract URL with revalidate and tags", async () => {
    fetchMock.mockResolvedValue(json({ data: [] }));
    await getCategories();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit & { next?: unknown }];
    expect(url).toBe("http://api.test/api/v1/categories");
    expect(init.next).toEqual({ revalidate: 60, tags: ["categories"] });
    expect(init.signal).toBeDefined();
  });

  it("merges API blocks over fallback blocks", async () => {
    fetchMock.mockResolvedValue(
      json({
        data: {
          blocks: { "closing.headline": "Custom" },
          settings: fallback.content.settings,
          publishedAt: "2026-01-01T00:00:00Z",
        },
      }),
    );
    const content = await getContent();
    expect(content.blocks["closing.headline"]).toBe("Custom");
    expect(content.blocks["vision"]).toBe(fallback.content.blocks["vision"]);
  });

  it("returns null for a 404 category", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "NOT_FOUND" } }, { status: 404 }));
    expect(await getCategory("nope")).toBeNull();
  });
});

describe("submit result mapping", () => {
  it("maps 201 to ok and sends an idempotency key", async () => {
    fetchMock.mockResolvedValue(json({ data: { id: "abc", status: "received" } }, { status: 201 }));
    expect(await submitEnquiry(enquiry)).toEqual({ status: "ok", id: "abc" });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://api.test/api/v1/enquiries");
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toMatch(/^[0-9a-f-]{36}$/);
    expect(JSON.parse(init.body as string)).toMatchObject({ email: "asha@example.com" });
  });

  it("maps 400 VALIDATION_ERROR with field details", async () => {
    fetchMock.mockResolvedValue(
      json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid",
            requestId: "r1",
            details: [{ path: ["email"], message: "Bad email" }],
          },
        },
        { status: 400 },
      ),
    );
    const result = await submitEnquiry(enquiry);
    expect(result).toMatchObject({ status: "validation", fieldErrors: { email: "Bad email" } });
  });

  it("maps 400 with a fieldErrors object", async () => {
    fetchMock.mockResolvedValue(
      json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid",
            requestId: "r",
            details: { fieldErrors: { message: ["Too short"] } },
          },
        },
        { status: 400 },
      ),
    );
    expect(
      await submitCareerInterest({
        name: "A B",
        email: "a@b.co",
        roleInterest: "Ops",
        message: "0123456789",
        website: "",
        startedAt: 1,
      }),
    ).toMatchObject({
      status: "validation",
      fieldErrors: { message: "Too short" },
    });
  });

  it("maps 429 to rate_limited with Retry-After", async () => {
    fetchMock.mockResolvedValue(
      json(
        { error: { code: "RATE_LIMITED", message: "slow", requestId: "r" } },
        { status: 429, headers: { "Retry-After": "30" } },
      ),
    );
    expect(await submitEnquiry(enquiry)).toMatchObject({
      status: "rate_limited",
      retryAfterSeconds: 30,
    });
  });

  it("maps fetch failure and 5xx to network_error", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    expect((await submitEnquiry(enquiry)).status).toBe("network_error");
    fetchMock.mockResolvedValue(
      json({ error: { code: "INTERNAL", message: "x", requestId: "r" } }, { status: 500 }),
    );
    expect((await submitEnquiry(enquiry)).status).toBe("network_error");
  });

  it("reports network_error when no API is configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    expect((await submitEnquiry(enquiry)).status).toBe("network_error");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
