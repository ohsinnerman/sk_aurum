/**
 * Image pipeline for Cloudflare Workers, where sharp (native code) cannot run.
 *
 * The admin panel already resizes and re-encodes photos in the browser before uploading (orientation applied, GPS and
 * camera metadata gone, long edge at most 2400px). This processor is the server-side safety net: it reads the real
 * dimensions from the file header, refuses decompression bombs, and strips any metadata that is still present
 * (JPEG APP1-APP15 and comments, PNG text/EXIF/time chunks, WebP EXIF/XMP). It keeps the file's own format and stores a
 * single variant; the website's image optimiser makes the smaller sizes at display time.
 *
 * AVIF is refused here because its metadata cannot be stripped reliably without a decoder.
 */
import { AppError } from "../../lib/errors.js";
import { sniffImageType, type ImageProcessor, type SniffedType } from "./media.sniff.js";

/** Same decompression-bomb guard as the sharp pipeline: about 64 megapixels. */
export const MAX_INPUT_PIXELS = 64_000_000;

/** A neutral ivory 1x1 PNG: the blur placeholder when the image cannot be decoded server-side. */
export const PLACEHOLDER_BLUR =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP89+5/PQAJGQOuZwJLDQAAAABJRU5ErkJggg==";

const FORMATS: Record<Exclude<SniffedType, "avif">, { contentType: string; extension: string }> = {
  jpeg: { contentType: "image/jpeg", extension: "jpg" },
  png: { contentType: "image/png", extension: "png" },
  webp: { contentType: "image/webp", extension: "webp" },
};

class BadImage extends Error {}

const u16be = (b: Buffer, o: number) => b.readUInt16BE(o);

// ---------------------------------------------------------------- JPEG

/** Start-of-frame markers carry the dimensions (C4 DHT, C8 JPG and CC DAC are not frames). */
const isSof = (m: number) => m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc;

function jpeg(buf: Buffer): { width: number; height: number; out: Buffer } {
  const keep: Buffer[] = [buf.subarray(0, 2)];
  let width = 0;
  let height = 0;
  let o = 2;
  while (o < buf.length) {
    if (buf[o] !== 0xff) throw new BadImage("corrupt JPEG marker");
    const marker = buf[o + 1];
    if (marker === undefined) throw new BadImage("truncated JPEG");
    if (marker === 0xff) {
      o += 1; // fill byte
      continue;
    }
    if (marker === 0xd9) {
      keep.push(buf.subarray(o, o + 2));
      break;
    }
    if (marker === 0xda) {
      // Start of scan: the compressed data runs to the end; nothing after it is metadata we can parse safely.
      keep.push(buf.subarray(o));
      break;
    }
    if (marker >= 0xd0 && marker <= 0xd7) {
      keep.push(buf.subarray(o, o + 2));
      o += 2;
      continue;
    }
    if (o + 4 > buf.length) throw new BadImage("truncated JPEG segment");
    const len = u16be(buf, o + 2);
    const end = o + 2 + len;
    if (len < 2 || end > buf.length) throw new BadImage("bad JPEG segment length");
    if (isSof(marker)) {
      if (len < 7) throw new BadImage("bad JPEG frame");
      height = u16be(buf, o + 5);
      width = u16be(buf, o + 7);
    }
    // Drop APP1..APP15 (EXIF, XMP, ICC, maker notes) and COM. Keep APP0 (JFIF) and every structural segment.
    const metadata = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (!metadata) keep.push(buf.subarray(o, end));
    o = end;
  }
  if (!width || !height) throw new BadImage("JPEG has no frame header");
  return { width, height, out: Buffer.concat(keep) };
}

// ---------------------------------------------------------------- PNG

const PNG_DROP = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);

function png(buf: Buffer): { width: number; height: number; out: Buffer } {
  const keep: Buffer[] = [buf.subarray(0, 8)];
  let width = 0;
  let height = 0;
  let o = 8;
  let sawEnd = false;
  while (o + 12 <= buf.length) {
    const len = buf.readUInt32BE(o);
    const type = buf.toString("ascii", o + 4, o + 8);
    const end = o + 12 + len;
    if (end > buf.length) throw new BadImage("truncated PNG chunk");
    if (type === "IHDR") {
      if (len < 8) throw new BadImage("bad IHDR");
      width = buf.readUInt32BE(o + 8);
      height = buf.readUInt32BE(o + 12);
    }
    if (!PNG_DROP.has(type)) keep.push(buf.subarray(o, end));
    o = end;
    if (type === "IEND") {
      sawEnd = true;
      break;
    }
  }
  if (!width || !height || !sawEnd) throw new BadImage("PNG is incomplete");
  return { width, height, out: Buffer.concat(keep) };
}

// ---------------------------------------------------------------- WebP

const WEBP_DROP = new Set(["EXIF", "XMP "]);
const VP8X_EXIF = 0x08;
const VP8X_XMP = 0x04;

function webp(buf: Buffer): { width: number; height: number; out: Buffer } {
  const chunks: Buffer[] = [];
  let width = 0;
  let height = 0;
  let o = 12;
  while (o + 8 <= buf.length) {
    const type = buf.toString("ascii", o, o + 4);
    const size = buf.readUInt32LE(o + 4);
    const end = o + 8 + size + (size % 2); // chunks are padded to an even size
    if (o + 8 + size > buf.length) throw new BadImage("truncated WebP chunk");
    const data = o + 8;
    if (type === "VP8X" && size >= 10) {
      width = 1 + buf.readUIntLE(data + 4, 3);
      height = 1 + buf.readUIntLE(data + 7, 3);
    } else if (type === "VP8 " && !width && size >= 10) {
      // Frame tag (3 bytes), start code (3 bytes), then 14-bit width and height.
      if (buf[data + 3] !== 0x9d || buf[data + 4] !== 0x01 || buf[data + 5] !== 0x2a) {
        throw new BadImage("bad VP8 start code");
      }
      width = buf.readUInt16LE(data + 6) & 0x3fff;
      height = buf.readUInt16LE(data + 8) & 0x3fff;
    } else if (type === "VP8L" && !width && size >= 5) {
      if (buf[data] !== 0x2f) throw new BadImage("bad VP8L signature");
      const bits = buf.readUInt32LE(data + 1);
      width = (bits & 0x3fff) + 1;
      height = ((bits >> 14) & 0x3fff) + 1;
    }
    if (!WEBP_DROP.has(type)) {
      const chunk = Buffer.from(buf.subarray(o, Math.min(end, buf.length)));
      if (type === "VP8X") chunk[8] = chunk[8]! & ~(VP8X_EXIF | VP8X_XMP);
      chunks.push(chunk);
    }
    o = end;
  }
  if (!width || !height) throw new BadImage("WebP has no image data");
  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(4 + body.length, 4);
  header.write("WEBP", 8, "ascii");
  return { width, height, out: Buffer.concat([header, body]) };
}

// ---------------------------------------------------------------- processor

export const processImageOnWorkers: ImageProcessor = async (input) => {
  const type = sniffImageType(input);
  if (type === "avif") {
    throw new AppError(
      "UNSUPPORTED_MEDIA_TYPE",
      "AVIF uploads are not supported on this server. Upload through the admin panel, which converts photos to WebP.",
    );
  }
  if (!type) throw new BadImage("unknown image type");
  const parsed = type === "jpeg" ? jpeg(input) : type === "png" ? png(input) : webp(input);
  if (parsed.width * parsed.height > MAX_INPUT_PIXELS) throw new BadImage("image too large");
  return {
    variants: [{ width: parsed.width, height: parsed.height, buffer: parsed.out }],
    blurDataUrl: PLACEHOLDER_BLUR,
    ...FORMATS[type],
  };
};
