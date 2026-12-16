import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testEnv } from "../../test-utils/app.js";
import {
  CloudinaryStorage,
  LocalStorage,
  MemoryStorage,
  R2Storage,
  createStorage,
  signCloudinaryParams,
} from "./index.js";

const png = Buffer.from("not-really-a-png");

describe("MemoryStorage", () => {
  it("stores, deletes and can fail", async () => {
    const s = new MemoryStorage("http://x.test/up");
    const { key, url } = await s.put(png, { contentType: "image/png", extension: "png" });
    expect(key).toMatch(/^[a-f0-9]{32}\.png$/);
    expect(url).toBe(`http://x.test/up/${key}`);
    expect(s.objects.get(key)?.contentType).toBe("image/png");
    await s.delete(key);
    expect(s.objects.size).toBe(0);
    s.setFailing(true);
    await expect(s.put(png, { contentType: "image/png", extension: "png" })).rejects.toThrow(
      "storage down",
    );
    await expect(s.delete(key)).rejects.toThrow("storage down");
    s.setFailing(new Error("boom"));
    await expect(s.delete(key)).rejects.toThrow("boom");
    s.setFailing(false);
    await s.put(png, { contentType: "image/png", extension: "png" });
  });
});

describe("LocalStorage", () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "skaurum-upload-"));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("writes a randomly named file and deletes it", async () => {
    const s = new LocalStorage(path.join(dir, "nested"), "http://localhost:4000/uploads/");
    const a = await s.put(png, { contentType: "image/webp", extension: "WEBP" });
    const b = await s.put(png, { contentType: "image/webp", extension: "webp" });
    expect(a.key).not.toBe(b.key);
    expect(a.key).toMatch(/^[a-f0-9]{32}\.webp$/);
    expect(a.url).toBe(`http://localhost:4000/uploads/${a.key}`);
    const file = path.join(dir, "nested", a.key);
    expect(readFileSync(file)).toEqual(png);
    await s.delete(a.key);
    expect(existsSync(file)).toBe(false);
    await expect(s.delete(a.key)).resolves.toBeUndefined();
  });

  it("rejects unsafe extensions and path-traversal keys", async () => {
    const s = new LocalStorage(dir, "http://x.test");
    await expect(s.put(png, { contentType: "x", extension: "../php" })).rejects.toThrow(
      "extension",
    );
    await expect(s.delete("../../etc/passwd")).rejects.toThrow("Invalid storage key");
  });
});

describe("CloudinaryStorage", () => {
  const opts = {
    cloudName: "demo",
    apiKey: "key",
    apiSecret: "secret",
    nowSeconds: () => 1700000000,
  };

  it("signs params alphabetically with the secret (sha1)", () => {
    const expected = createHash("sha1").update("public_id=a&timestamp=1secret").digest("hex");
    expect(signCloudinaryParams({ timestamp: "1", public_id: "a" }, "secret")).toBe(expected);
  });

  it("uploads with a signed multipart form", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      Response.json({
        public_id: "sk-aurum/abc",
        secure_url: "https://res.cloudinary.com/demo/x.png",
      }),
    );
    const s = new CloudinaryStorage({ ...opts, fetchImpl });
    const out = await s.put(png, { contentType: "image/png", extension: "png" });
    expect(out).toEqual({ key: "sk-aurum/abc", url: "https://res.cloudinary.com/demo/x.png" });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.cloudinary.com/v1_1/demo/image/upload");
    const form = init.body as FormData;
    const publicId = form.get("public_id") as string;
    expect(publicId).toMatch(/^sk-aurum\/[a-f0-9]{32}$/);
    expect(form.get("api_key")).toBe("key");
    expect(form.get("timestamp")).toBe("1700000000");
    expect(form.get("signature")).toBe(
      signCloudinaryParams({ public_id: publicId, timestamp: "1700000000" }, "secret"),
    );
    expect(form.get("file")).toBeInstanceOf(Blob);
  });

  it("throws on upload failure or malformed responses", async () => {
    const bad = new CloudinaryStorage({
      ...opts,
      fetchImpl: vi.fn().mockResolvedValue(new Response("no", { status: 401 })),
    });
    await expect(bad.put(png, { contentType: "image/png", extension: "png" })).rejects.toThrow(
      "HTTP 401",
    );
    const odd = new CloudinaryStorage({
      ...opts,
      fetchImpl: vi.fn().mockResolvedValue(Response.json({})),
    });
    await expect(odd.put(png, { contentType: "image/png", extension: "png" })).rejects.toThrow(
      "unexpected",
    );
  });

  it("deletes via destroy with a signature", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({ result: "ok" }));
    await new CloudinaryStorage({ ...opts, fetchImpl }).delete("sk-aurum/abc");
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.cloudinary.com/v1_1/demo/image/destroy");
    const body = init.body as URLSearchParams;
    expect(body.get("public_id")).toBe("sk-aurum/abc");
    expect(body.get("signature")).toBe(
      signCloudinaryParams({ public_id: "sk-aurum/abc", timestamp: "1700000000" }, "secret"),
    );
    const failing = new CloudinaryStorage({
      ...opts,
      fetchImpl: vi.fn().mockResolvedValue(new Response("", { status: 500 })),
    });
    await expect(failing.delete("x")).rejects.toThrow("HTTP 500");
  });

  it("uses the real clock by default", () => {
    expect(new CloudinaryStorage({ cloudName: "c", apiKey: "k", apiSecret: "s" })).toBeDefined();
  });
});

describe("createStorage", () => {
  it("picks the adapter from STORAGE_PROVIDER", () => {
    expect(createStorage(testEnv())).toBeInstanceOf(LocalStorage);
    const env = testEnv({
      STORAGE_PROVIDER: "cloudinary",
      CLOUDINARY_CLOUD_NAME: "c",
      CLOUDINARY_API_KEY: "k",
      CLOUDINARY_API_SECRET: "s",
    });
    expect(createStorage(env)).toBeInstanceOf(CloudinaryStorage);
    const r2 = testEnv({
      STORAGE_PROVIDER: "r2",
      R2_ACCOUNT_ID: "acc",
      R2_ACCESS_KEY_ID: "k",
      R2_SECRET_ACCESS_KEY: "s",
      R2_BUCKET: "media",
      R2_PUBLIC_BASE_URL: "https://media.example.com",
    });
    expect(createStorage(r2)).toBeInstanceOf(R2Storage);
  });
});

describe("R2Storage", () => {
  const base = {
    accountId: "acc123",
    accessKeyId: "AKIDEXAMPLE",
    secretAccessKey: "secret",
    bucket: "sk-aurum-media",
    publicBaseUrl: "https://media.example.com/",
  };

  it("PUTs a signed, immutable object and returns its public URL", async () => {
    const calls: Request[] = [];
    const fetchImpl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      calls.push(new Request(input, init));
      return new Response(null, { status: 200 });
    });
    const s = new R2Storage({ ...base, fetchImpl: fetchImpl });
    const out = await s.put(png, { contentType: "image/webp", extension: "webp" });
    expect(out.key).toMatch(/^media\/[a-f0-9]{32}\.webp$/);
    expect(out.url).toBe(`https://media.example.com/${out.key}`);
    const req = calls[0]!;
    expect(req.method).toBe("PUT");
    expect(req.url).toBe(`https://acc123.r2.cloudflarestorage.com/sk-aurum-media/${out.key}`);
    expect(req.headers.get("content-type")).toBe("image/webp");
    expect(req.headers.get("cache-control")).toContain("immutable");
    expect(req.headers.get("authorization")).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/\d{8}\/auto\/s3\/aws4_request/,
    );
    expect(Buffer.from(await req.arrayBuffer()).equals(png)).toBe(true);
  });

  it("DELETEs by key, treats 404 as done and throws on other errors", async () => {
    const statuses = [204, 404, 500];
    const urls: string[] = [];
    const fetchImpl = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const r = new Request(input, init);
      urls.push(`${r.method} ${r.url}`);
      return new Response(null, { status: statuses.shift() });
    });
    const s = new R2Storage({
      ...base,
      endpoint: "http://r2.test/",
      fetchImpl: fetchImpl,
    });
    await s.delete("media/a.webp");
    await s.delete("media/a.webp");
    await expect(s.delete("media/a.webp")).rejects.toThrow("R2 delete failed with HTTP 500");
    expect(urls[0]).toBe("DELETE http://r2.test/sk-aurum-media/media/a.webp");
  });

  it("throws when the upload is rejected", async () => {
    const fetchImpl = vi.fn(async () => new Response("denied", { status: 403 }));
    const s = new R2Storage({ ...base, fetchImpl: fetchImpl });
    await expect(s.put(png, { contentType: "image/png", extension: "png" })).rejects.toThrow(
      "R2 upload failed with HTTP 403",
    );
  });
});
