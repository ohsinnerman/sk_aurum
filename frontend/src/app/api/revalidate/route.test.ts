import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const revalidateTag = vi.fn();
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidateTag: (...a: unknown[]) => revalidateTag(...a),
  revalidatePath: (...a: unknown[]) => revalidatePath(...a),
}));

import { POST } from "./route";

const SECRET = "test-secret-value-123";

function req(body: unknown, secret: string | null = SECRET, raw?: string): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (secret !== null) headers["x-revalidate-secret"] = secret;
  return new Request("http://localhost:3000/api/revalidate", {
    method: "POST",
    headers,
    body: raw ?? JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.stubEnv("REVALIDATE_SECRET", SECRET);
  revalidateTag.mockReset();
  revalidatePath.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/revalidate", () => {
  it("revalidates each tag and the root layout with a good secret", async () => {
    const res = await POST(req({ tags: ["content", "categories", "openings"] }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.revalidated).toBe(true);
    expect(typeof json.now).toBe("number");
    expect(revalidateTag.mock.calls.map((c) => c[0])).toEqual([
      "content",
      "categories",
      "openings",
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("deduplicates repeated tags", async () => {
    await POST(req({ tags: ["content", "content"] }));
    expect(revalidateTag).toHaveBeenCalledTimes(1);
  });

  it("rejects a wrong secret with 401 and does nothing", async () => {
    const res = await POST(req({ tags: ["content"] }, "wrong-secret-value-1"));
    expect(res.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("rejects a secret of a different length without throwing", async () => {
    expect((await POST(req({ tags: ["content"] }, "x"))).status).toBe(401);
  });

  it("rejects a missing secret header", async () => {
    expect((await POST(req({ tags: ["content"] }, null))).status).toBe(401);
  });

  it("rejects everything when REVALIDATE_SECRET is unset, even an empty header", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    expect((await POST(req({ tags: ["content"] }, ""))).status).toBe(401);
    expect((await POST(req({ tags: ["content"] }))).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it.each([
    ["unknown tag", { tags: ["secrets"] }],
    ["mixed good and bad tags", { tags: ["content", "nope"] }],
    ["empty list", { tags: [] }],
    ["not an array", { tags: "content" }],
    ["non-string tag", { tags: [1] }],
    ["missing tags", {}],
    ["null body", null],
  ])("returns 400 for %s", async (_name, body) => {
    const res = await POST(req(body));
    expect(res.status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("returns 400 for a body that is not JSON", async () => {
    expect((await POST(req(null, SECRET, "not json"))).status).toBe(400);
  });
});
