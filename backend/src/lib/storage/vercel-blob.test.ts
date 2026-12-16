import { afterEach, describe, expect, it, vi } from "vitest";
import { testEnv } from "../../test-utils/app.js";
import { LocalStorage, VercelBlobStorage, createStorage } from "./index.js";

const png = Buffer.from("not-really-a-png");

describe("VercelBlobStorage", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("puts a public blob under media/ with a random name and returns its URL", async () => {
    const putImpl = vi
      .fn()
      .mockResolvedValue({ url: "https://abc.public.blob.vercel-storage.com/media/x.webp" });
    const s = new VercelBlobStorage({ token: "tok", putImpl });
    const out = await s.put(png, { contentType: "image/webp", extension: "WEBP" });
    expect(out.url).toBe("https://abc.public.blob.vercel-storage.com/media/x.webp");
    expect(out.key).toBe(out.url);
    const [pathname, body, options] = putImpl.mock.calls[0] as [
      string,
      Buffer,
      Record<string, unknown>,
    ];
    expect(pathname).toMatch(/^media\/[a-f0-9]{32}\.webp$/);
    expect(body).toBe(png);
    expect(options).toMatchObject({ access: "public", contentType: "image/webp", token: "tok" });
  });

  it("rejects unsafe extensions", async () => {
    const s = new VercelBlobStorage({ token: "t", putImpl: vi.fn() });
    await expect(s.put(png, { contentType: "x", extension: "../x" })).rejects.toThrow("extension");
  });

  it("deletes by URL with the token", async () => {
    const delImpl = vi.fn().mockResolvedValue(undefined);
    await new VercelBlobStorage({ token: "tok", delImpl }).delete(
      "https://a.public.blob.vercel-storage.com/media/x.webp",
    );
    expect(delImpl).toHaveBeenCalledWith("https://a.public.blob.vercel-storage.com/media/x.webp", {
      token: "tok",
    });
  });

  it("is selected by STORAGE_PROVIDER=vercel-blob and needs the token", () => {
    const env = testEnv({ STORAGE_PROVIDER: "vercel-blob", BLOB_READ_WRITE_TOKEN: "tok" });
    expect(createStorage(env)).toBeInstanceOf(VercelBlobStorage);
    expect(() => testEnv({ STORAGE_PROVIDER: "vercel-blob" })).toThrow("BLOB_READ_WRITE_TOKEN");
  });

  it("LocalStorage refuses to start on Vercel", () => {
    vi.stubEnv("VERCEL", "1");
    expect(() => new LocalStorage("/tmp/x", "http://x.test")).toThrow("Vercel");
    expect(() => testEnv({ STORAGE_PROVIDER: "local", VERCEL: "1" })).toThrow(
      "cannot be used on Vercel",
    );
  });
});
