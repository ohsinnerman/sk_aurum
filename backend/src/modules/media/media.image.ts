import sharp from "sharp";

export type SniffedType = "jpeg" | "png" | "webp" | "avif";

/**
 * Identifies the image format from the file's leading bytes. The client's declared MIME type and
 * file extension are never consulted.
 */
export function sniffImageType(buf: Buffer): SniffedType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "png";
  }
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  if (buf.length >= 12 && buf.toString("ascii", 4, 8) === "ftyp") {
    const brand = buf.toString("ascii", 8, 12);
    if (brand === "avif" || brand === "avis") return "avif";
  }
  return null;
}

export const MAX_LONG_EDGE = 2400;
export const VARIANT_WIDTHS = [640, 1280, MAX_LONG_EDGE] as const;
/** Decompression-bomb guard: about 64 megapixels. */
const MAX_INPUT_PIXELS = 64_000_000;

export interface ProcessedVariant {
  width: number;
  height: number;
  buffer: Buffer;
}

export interface ProcessedImage {
  /** Ascending by width. The last entry is the primary (largest) image. */
  variants: ProcessedVariant[];
  blurDataUrl: string;
}

const open = (input: Buffer) =>
  // rotate() applies the EXIF orientation. Sharp drops all metadata (EXIF, GPS, XMP) on output
  // unless withMetadata() is called, which we never do.
  sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" }).rotate();

/**
 * Re-encodes the upload as WebP: orientation applied, metadata stripped, long edge capped at
 * 2400px, plus smaller responsive variants and a 16px blur placeholder.
 * Throws if the bytes are not a decodable image.
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const main = await open(input)
    .resize({
      width: MAX_LONG_EDGE,
      height: MAX_LONG_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  const variants: ProcessedVariant[] = [];
  for (const width of VARIANT_WIDTHS) {
    if (width >= main.info.width) continue;
    const v = await open(input)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    variants.push({ width: v.info.width, height: v.info.height, buffer: v.data });
  }
  variants.push({ width: main.info.width, height: main.info.height, buffer: main.data });

  const blur = await open(input).resize({ width: 16 }).webp({ quality: 40 }).toBuffer();
  return { variants, blurDataUrl: `data:image/webp;base64,${blur.toString("base64")}` };
}
