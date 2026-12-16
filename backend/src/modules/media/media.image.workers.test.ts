import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { makeJpegWithExif, makePng } from "../../test-utils/images.js";
import {
  MAX_INPUT_PIXELS,
  PLACEHOLDER_BLUR,
  processImageOnWorkers,
} from "./media.image.workers.js";

const base = () =>
  sharp({ create: { width: 90, height: 50, channels: 3, background: { r: 1, g: 2, b: 3 } } });

describe("Workers image pipeline (no sharp at runtime)", () => {
  it("strips EXIF from JPEG, keeps it decodable and reads the real size", async () => {
    const input = await makeJpegWithExif(120, 80);
    expect(input.includes(Buffer.from("SecretCam"))).toBe(true);
    const out = await processImageOnWorkers(input);
    const v = out.variants[0]!;
    expect(out.variants).toHaveLength(1);
    expect([v.width, v.height]).toEqual([120, 80]);
    expect(out.contentType).toBe("image/jpeg");
    expect(out.extension).toBe("jpg");
    expect(v.buffer.includes(Buffer.from("SecretCam"))).toBe(false);
    expect(v.buffer.includes(Buffer.from("secret-owner-name"))).toBe(false);
    const meta = await sharp(v.buffer).metadata();
    expect(meta.exif).toBeUndefined();
    expect([meta.width, meta.height]).toEqual([120, 80]);
    expect(out.blurDataUrl).toBe(PLACEHOLDER_BLUR);
  });

  it("drops PNG text and EXIF chunks", async () => {
    const input = await base()
      .withExif({ IFD0: { Make: "SecretCam" } })
      .png()
      .toBuffer();
    expect(input.includes(Buffer.from("eXIf"))).toBe(true);
    const out = await processImageOnWorkers(input);
    const v = out.variants[0]!;
    expect([v.width, v.height, out.contentType]).toEqual([90, 50, "image/png"]);
    expect(v.buffer.includes(Buffer.from("eXIf"))).toBe(false);
    expect(v.buffer.includes(Buffer.from("SecretCam"))).toBe(false);
    expect((await sharp(v.buffer).metadata()).width).toBe(90);
    const plain = await processImageOnWorkers(await makePng(30, 20));
    expect([plain.variants[0]!.width, plain.variants[0]!.height]).toEqual([30, 20]);
  });

  it("drops WebP EXIF/XMP chunks, clears the VP8X flags and fixes the RIFF size", async () => {
    const input = await base()
      .withExif({ IFD0: { Make: "SecretCam" } })
      .webp()
      .toBuffer();
    expect(input.includes(Buffer.from("SecretCam"))).toBe(true);
    const out = await processImageOnWorkers(input);
    const v = out.variants[0]!;
    expect([v.width, v.height, out.contentType]).toEqual([90, 50, "image/webp"]);
    expect(v.buffer.includes(Buffer.from("SecretCam"))).toBe(false);
    expect(v.buffer.readUInt32LE(4)).toBe(v.buffer.length - 8);
    const meta = await sharp(v.buffer).metadata();
    expect(meta.exif).toBeUndefined();
    expect([meta.width, meta.height]).toEqual([90, 50]);
  });

  it("reads lossless and simple lossy WebP sizes", async () => {
    for (const opts of [{ lossless: true }, { quality: 50 }]) {
      const out = await processImageOnWorkers(await base().webp(opts).toBuffer());
      expect([out.variants[0]!.width, out.variants[0]!.height]).toEqual([90, 50]);
    }
  });

  it("refuses AVIF with a clear message, and corrupt or truncated files", async () => {
    const avif = Buffer.concat([
      Buffer.from([0, 0, 0, 0x1c]),
      Buffer.from("ftypavif"),
      Buffer.alloc(20),
    ]);
    await expect(processImageOnWorkers(avif)).rejects.toMatchObject({
      status: 415,
      message: expect.stringContaining("AVIF") as unknown,
    });
    const jpeg = await makeJpegWithExif();
    await expect(processImageOnWorkers(jpeg.subarray(0, 40))).rejects.toThrow();
    const png = await makePng();
    await expect(processImageOnWorkers(png.subarray(0, 30))).rejects.toThrow();
    await expect(processImageOnWorkers(Buffer.from("not an image at all"))).rejects.toThrow();
  });

  it("refuses decompression bombs from the header alone", async () => {
    // A PNG header claiming 10000x10000 pixels (above the 64 MP guard), with a valid IEND.
    const png = await makePng(10, 10);
    const bomb = Buffer.from(png);
    bomb.writeUInt32BE(10_000, 16);
    bomb.writeUInt32BE(10_000, 20);
    expect(10_000 * 10_000).toBeGreaterThan(MAX_INPUT_PIXELS);
    await expect(processImageOnWorkers(bomb)).rejects.toThrow(/too large/);
  });
});
