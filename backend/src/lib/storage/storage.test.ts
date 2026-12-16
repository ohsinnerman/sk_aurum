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
  });
});
