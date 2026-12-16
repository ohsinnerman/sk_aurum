import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocalStorage } from "../../lib/storage/local.js";
import { MemoryStorage } from "../../lib/storage/memory.js";
import {
  createTestApp,
  errBody,
  seedTestData,
  testEnv,
  type TestApp,
} from "../../test-utils/app.js";
import { adminRequest, signIn, type Session } from "../../test-utils/auth.js";
import { makeJpegWithExif, makePng } from "../../test-utils/images.js";
import { multipartBody, type FilePart } from "../../test-utils/multipart.js";
import { processImage, sniffImageType } from "./media.image.js";

interface Media {
  id: string;
  url: string;
  alt: string;
  width: number;
  height: number;
  mimeType: string;
  bytes: number;
  blurDataUrl: string;
  variants: Array<{ width: number; height: number; url: string }>;
}

describe("media", () => {
  let t: TestApp;
  let editor: Session;
  beforeEach(async () => {
    t = await createTestApp();
    await seedTestData(t.prisma);
    editor = await signIn(t, { role: "EDITOR", email: "ed@example.com" });
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await t.close();
  });

  const upload = (
    fields: Record<string, string>,
    file?: FilePart,
    session: Session | null = editor,
    csrf = true,
  ) => {
    const { payload, headers } = multipartBody(fields, file);
    return t.app.inject({
      method: "POST",
      url: "/api/v1/admin/media",
      payload,
      headers: {
        ...headers,
        ...(session ? { cookie: session.cookieHeader() } : {}),
        ...(session && csrf ? { "x-csrf-token": session.csrf } : {}),
      },
    });
  };
  const png = async (name = "photo.png") => ({
    filename: name,
    contentType: "image/png",
    data: await makePng(),
  });

  describe("upload", () => {
    it("re-encodes to WebP, stores variants, records metadata and attaches to a category", async () => {
      const cat = await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } });
      const big = await sharp({
        create: { width: 3000, height: 2000, channels: 3, background: "#336699" },
      })
        .jpeg()
        .toBuffer();
      const res = await upload(
        { alt: "A <b>big</b> photo", categoryId: cat.id },
        { filename: "huge.jpg", contentType: "image/jpeg", data: big },
      );
      expect(res.statusCode).toBe(201);
      const m = res.json<{ data: Media }>().data;
      expect(m).toMatchObject({
        alt: "A big photo",
        width: 2400,
        height: 1600,
        mimeType: "image/webp",
      });
      expect(m.variants.map((v) => v.width)).toEqual([640, 1280, 2400]);
      expect(m.url).toBe(m.variants[2]?.url);
      expect(m.blurDataUrl).toMatch(/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/);
      expect(m.bytes).toBeGreaterThan(0);

      expect(t.storage.objects.size).toBe(3);
      for (const [key, obj] of t.storage.objects) {
        expect(key).toMatch(/^[a-f0-9]{32}\.webp$/);
        expect(obj.contentType).toBe("image/webp");
        const meta = await sharp(obj.buffer).metadata();
        expect(meta.format).toBe("webp");
        expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBeLessThanOrEqual(2400);
      }
      // Original filename is never used.
      expect([...t.storage.objects.keys()].join()).not.toContain("huge");

      const link = await t.prisma.categoryMedia.findFirstOrThrow({ where: { categoryId: cat.id } });
      expect(link.mediaId).toBe(m.id);
      const pub = await t.app.inject({ method: "GET", url: "/api/v1/categories/electronics" });
      expect(pub.json<{ data: { coverImage: { id: string } } }>().data.coverImage.id).toBe(m.id);
      expect(await t.prisma.auditLog.count({ where: { action: "media.upload" } })).toBe(1);
    });

    it("keeps small images at their size with a single variant and attaches to an item", async () => {
      const cat = await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } });
      const item = await t.prisma.productItem.create({
        data: { categoryId: cat.id, name: "P", slug: "p", description: "d" },
      });
      const res = await upload({ alt: "Small", itemId: item.id }, await png());
      expect(res.statusCode).toBe(201);
      const m = res.json<{ data: Media }>().data;
      expect(m).toMatchObject({ width: 100, height: 60 });
      expect(m.variants).toHaveLength(1);
      expect(await t.prisma.itemMedia.count({ where: { itemId: item.id } })).toBe(1);
      const second = await upload({ alt: "Second", itemId: item.id }, await png());
      expect(second.statusCode).toBe(201);
      const links = await t.prisma.itemMedia.findMany({
        where: { itemId: item.id },
        orderBy: { sortOrder: "asc" },
      });
      expect(links.map((l) => l.sortOrder)).toEqual([1, 2]);
    });

    it("accepts WebP input and detects a PNG disguised with a .jpg name by its bytes", async () => {
      const webp = await sharp(await makePng())
        .webp()
        .toBuffer();
      expect(
        (
          await upload(
            { alt: "w" },
            { filename: "x.exe", contentType: "application/x-msdownload", data: webp },
          )
        ).statusCode,
      ).toBe(201);
      expect(
        (
          await upload(
            { alt: "p" },
            { filename: "really-png.jpg", contentType: "image/jpeg", data: await makePng() },
          )
        ).statusCode,
      ).toBe(201);
    });

    it("strips EXIF/GPS metadata and applies the orientation", async () => {
      const src = await makeJpegWithExif(120, 80);
      expect((await sharp(src).metadata()).exif).toBeTruthy();
      const res = await upload(
        { alt: "exif" },
        { filename: "e.jpg", contentType: "image/jpeg", data: src },
      );
      expect(res.statusCode).toBe(201);
      const m = res.json<{ data: Media }>().data;
      // Orientation 6 swaps the axes.
      expect(m).toMatchObject({ width: 80, height: 120 });
      for (const obj of t.storage.objects.values()) {
        const meta = await sharp(obj.buffer).metadata();
        expect(meta.exif).toBeUndefined();
        expect(meta.xmp).toBeUndefined();
        expect(meta.icc).toBeUndefined();
        expect(obj.buffer.includes(Buffer.from("SecretCam"))).toBe(false);
        expect(obj.buffer.includes(Buffer.from("secret-owner-name"))).toBe(false);
      }
    });

    it("rejects files whose bytes are not JPEG/PNG/WebP/AVIF with 415 and stores nothing", async () => {
      const cases: Array<[string, Buffer]> = [
        ["html", Buffer.from("<html><script>alert(1)</script></html>")],
        [
          "svg",
          Buffer.from(
            '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
          ),
        ],
        ["exe", Buffer.concat([Buffer.from("MZ"), randomBytes(200)])],
        ["gif", Buffer.from("GIF89a" + "x".repeat(50))],
        ["pdf", Buffer.from("%PDF-1.7\n" + "x".repeat(50))],
        ["empty-ish", Buffer.from("ab")],
      ];
      for (const [label, data] of cases) {
        const res = await upload(
          { alt: "spoof" },
          { filename: "photo.jpg", contentType: "image/jpeg", data },
        );
        expect(res.statusCode, label).toBe(415);
        expect(errBody(res).error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
      }
      expect(await t.prisma.mediaAsset.count()).toBe(0);
      expect(t.storage.objects.size).toBe(0);
    });

    it("rejects an image with valid magic bytes but corrupt contents", async () => {
      const broken = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        randomBytes(300),
      ]);
      const res = await upload(
        { alt: "broken" },
        { filename: "b.png", contentType: "image/png", data: broken },
      );
      expect(res.statusCode).toBe(415);
      expect(t.storage.objects.size).toBe(0);
    });

    it("validates alt text, file presence and target ids", async () => {
      expect((await upload({}, await png())).statusCode).toBe(400);
      expect((await upload({ alt: "   " }, await png())).statusCode).toBe(400);
      expect((await upload({ alt: "<b></b>" }, await png())).statusCode).toBe(400);
      expect((await upload({ alt: "no file" })).statusCode).toBe(400);
      expect(
        (await upload({ alt: "wrong name" }, { ...(await png()), fieldName: "image" })).statusCode,
      ).toBe(400);
      const cat = await upload({ alt: "x", categoryId: "ghost" }, await png());
      expect(cat.statusCode).toBe(400);
      expect(errBody(cat).error.details).toEqual([
        { field: "categoryId", message: "Category does not exist" },
      ]);
      expect((await upload({ alt: "x", itemId: "ghost" }, await png())).statusCode).toBe(400);
      expect(await t.prisma.mediaAsset.count()).toBe(0);
    });

    it("413s a file over 5 MB", async () => {
      const huge = Buffer.concat([await makePng(), Buffer.alloc(5 * 1024 * 1024 + 10)]);
      const res = await upload(
        { alt: "too big" },
        { filename: "h.png", contentType: "image/png", data: huge },
      );
      expect(res.statusCode).toBe(413);
      expect(errBody(res).error.code).toBe("PAYLOAD_TOO_LARGE");
      expect(t.storage.objects.size).toBe(0);
    });

    it("415s a non-multipart request", async () => {
      const res = await t.app.inject({
        method: "POST",
        url: "/api/v1/admin/media",
        headers: { cookie: editor.cookieHeader(), "x-csrf-token": editor.csrf },
        payload: { alt: "json" },
      });
      expect(res.statusCode).toBe(415);
    });

    it("requires authentication and CSRF", async () => {
      expect((await upload({ alt: "x" }, await png(), null)).statusCode).toBe(401);
      const noCsrf = await upload({ alt: "x" }, await png(), editor, false);
      expect(noCsrf.statusCode).toBe(403);
    });

    it("returns a clean error and persists nothing when storage is down", async () => {
      t.storage.setFailing(true);
      const res = await upload({ alt: "x" }, await png());
      expect(res.statusCode).toBe(500);
      const err = errBody(res).error;
      expect(err.code).toBe("INTERNAL");
      expect(err.message).toContain("Nothing was saved");
      expect(res.body).not.toContain("storage down");
      expect(await t.prisma.mediaAsset.count()).toBe(0);
    });

    it("removes already-stored variants when a later put fails", async () => {
      class FlakyStorage extends MemoryStorage {
        puts = 0;
        override async put(...args: Parameters<MemoryStorage["put"]>) {
          this.puts += 1;
          if (this.puts === 2) throw new Error("second put failed");
          return super.put(...args);
        }
      }
      await t.close();
      const storage = new FlakyStorage();
      t = await createTestApp({ storage });
      editor = await signIn(t, { role: "EDITOR" });
      const big = await sharp({
        create: { width: 1500, height: 900, channels: 3, background: "#123456" },
      })
        .png()
        .toBuffer();
      const res = await upload(
        { alt: "x" },
        { filename: "a.png", contentType: "image/png", data: big },
      );
      expect(res.statusCode).toBe(500);
      expect(storage.objects.size).toBe(0);
      expect(await t.prisma.mediaAsset.count()).toBe(0);
    });

    it("removes stored files when the database write fails", async () => {
      vi.spyOn(t.prisma.mediaAsset, "create").mockRejectedValueOnce(new Error("db down"));
      const res = await upload({ alt: "x" }, await png());
      expect(res.statusCode).toBe(500);
      expect(t.storage.objects.size).toBe(0);
    });

    it("removes the asset row again when attaching it to a gallery fails (D1 has no transactions)", async () => {
      const cat = await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } });
      vi.spyOn(t.prisma.categoryMedia, "create").mockRejectedValueOnce(new Error("db down"));
      const res = await upload({ alt: "x", categoryId: cat.id }, await png());
      expect(res.statusCode).toBe(500);
      expect(await t.prisma.mediaAsset.count()).toBe(0);
      expect(t.storage.objects.size).toBe(0);
    });
  });

  describe("manage", () => {
    const seedOne = async () => {
      const res = await upload({ alt: "Original" }, await png());
      return res.json<{ data: Media }>().data;
    };

    it("lists with pagination and filters, and gets one", async () => {
      const cat = await t.prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } });
      await seedOne();
      await seedOne();
      await upload({ alt: "In category", categoryId: cat.id }, await png());
      const run = adminRequest(t, editor);
      const all = await run("GET", "/media?pageSize=2");
      expect(all.json<{ meta: unknown }>().meta).toEqual({ page: 1, pageSize: 2, total: 3 });
      const filtered = await run("GET", `/media?categoryId=${cat.id}`);
      expect(filtered.json<{ data: Media[] }>().data.map((m) => m.alt)).toEqual(["In category"]);
      const items = await run("GET", "/media?itemId=ghost");
      expect(items.json<{ data: Media[] }>().data).toEqual([]);
      const first = all.json<{ data: Media[] }>().data[0];
      expect((await run("GET", `/media/${first?.id}`)).statusCode).toBe(200);
      expect((await run("GET", "/media/missing")).statusCode).toBe(404);
      expect((await t.app.inject({ method: "GET", url: "/api/v1/admin/media" })).statusCode).toBe(
        401,
      );
    });

    it("updates alt text (required, sanitised) and audits the change", async () => {
      const m = await seedOne();
      const run = adminRequest(t, editor);
      const ok = await run("PATCH", `/media/${m.id}`, { alt: "New <i>alt</i>" });
      expect(ok.statusCode).toBe(200);
      expect(ok.json<{ data: Media }>().data.alt).toBe("New alt");
      expect((await run("PATCH", `/media/${m.id}`, { alt: "" })).statusCode).toBe(400);
      expect((await run("PATCH", `/media/${m.id}`, { alt: "<b></b>" })).statusCode).toBe(400);
      expect((await run("PATCH", "/media/missing", { alt: "x" })).statusCode).toBe(404);
      const audit = await t.prisma.auditLog.findFirstOrThrow({ where: { action: "media.update" } });
      expect(audit.diff).toEqual({ alt: { from: "Original", to: "New alt" } });
    });

    it("deletes the row and every stored variant", async () => {
      const big = await sharp({
        create: { width: 1500, height: 900, channels: 3, background: "#123456" },
      })
        .png()
        .toBuffer();
      const res = await upload(
        { alt: "x" },
        { filename: "a.png", contentType: "image/png", data: big },
      );
      const m = res.json<{ data: Media }>().data;
      expect(t.storage.objects.size).toBe(m.variants.length);
      expect(m.variants.length).toBeGreaterThan(1);
      const run = adminRequest(t, editor);
      expect((await run("DELETE", `/media/${m.id}`)).statusCode).toBe(200);
      expect(await t.prisma.mediaAsset.count()).toBe(0);
      expect(t.storage.objects.size).toBe(0);
      expect((await run("DELETE", `/media/${m.id}`)).statusCode).toBe(404);
    });

    it("still deletes the row when storage cleanup fails (and logs it)", async () => {
      const m = await seedOne();
      t.storage.setFailing(true);
      const res = await adminRequest(t, editor)("DELETE", `/media/${m.id}`);
      expect(res.statusCode).toBe(200);
      expect(await t.prisma.mediaAsset.count()).toBe(0);
    });
  });

  // Disk-served /uploads (LocalStorage) is Node-only; the Worker uses R2 public URLs.
  describe.skipIf(process.env.FASTIFY_LITE)("serving /uploads", () => {
    it("serves LocalStorage files with long immutable cache headers", async () => {
      await t.close();
      const env = testEnv();
      const storage = new LocalStorage(env.UPLOAD_DIR, "http://localhost:4000/uploads");
      t = await createTestApp({ storage: storage });
      const stored = await storage.put(
        await sharp(await makePng())
          .webp()
          .toBuffer(),
        { contentType: "image/webp", extension: "webp" },
      );
      const res = await t.app.inject({ method: "GET", url: `/uploads/${stored.key}` });
      expect(res.statusCode).toBe(200);
      expect(res.headers["content-type"]).toBe("image/webp");
      expect(res.headers["cache-control"]).toContain("max-age=31536000");
      expect(res.headers["cache-control"]).toContain("immutable");
      expect(res.headers["x-content-type-options"]).toBe("nosniff");
      expect(
        (await t.app.inject({ method: "GET", url: "/uploads/../../etc/passwd" })).statusCode,
      ).toBe(404);
      expect([403, 404]).toContain(
        (await t.app.inject({ method: "GET", url: "/uploads/" })).statusCode,
      );
      await storage.delete(stored.key);
    });

    it("does not mount /uploads for Cloudinary storage", async () => {
      await t.close();
      t = await createTestApp({
        env: {
          STORAGE_PROVIDER: "cloudinary",
          CLOUDINARY_CLOUD_NAME: "c",
          CLOUDINARY_API_KEY: "k",
          CLOUDINARY_API_SECRET: "s",
        },
      });
      expect(
        (await t.app.inject({ method: "GET", url: "/uploads/anything.webp" })).statusCode,
      ).toBe(404);
    });
  });
});

describe("image helpers", () => {
  it("sniffs formats from magic bytes only", async () => {
    expect(sniffImageType(await makePng())).toBe("png");
    expect(
      sniffImageType(
        await sharp(await makePng())
          .jpeg()
          .toBuffer(),
      ),
    ).toBe("jpeg");
    expect(
      sniffImageType(
        await sharp(await makePng())
          .webp()
          .toBuffer(),
      ),
    ).toBe("webp");
    expect(
      sniffImageType(
        await sharp(await makePng())
          .avif()
          .toBuffer(),
      ),
    ).toBe("avif");
    expect(sniffImageType(Buffer.from("GIF89a"))).toBeNull();
    expect(sniffImageType(Buffer.from("<svg></svg>"))).toBeNull();
    expect(sniffImageType(Buffer.alloc(0))).toBeNull();
    expect(sniffImageType(Buffer.from("RIFF....WAVE"))).toBeNull();
    expect(sniffImageType(Buffer.from("....ftypheic...."))).toBeNull();
  });

  it("caps the long edge and never enlarges", async () => {
    const out = await processImage(
      await sharp({ create: { width: 4000, height: 1000, channels: 3, background: "#fff" } })
        .png()
        .toBuffer(),
    );
    const last = out.variants[out.variants.length - 1];
    expect(last).toMatchObject({ width: 2400, height: 600 });
    const small = await processImage(await makePng(50, 50));
    expect(small.variants).toHaveLength(1);
    expect(small.variants[0]).toMatchObject({ width: 50, height: 50 });
  });
});
