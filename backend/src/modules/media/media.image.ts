import sharp from "sharp";

import type { ImageProcessor, ProcessedImage, ProcessedVariant } from "./media.sniff.js";

export { sniffImageType, type SniffedType } from "./media.sniff.js";
export type { ImageProcessor, ProcessedImage, ProcessedVariant } from "./media.sniff.js";

export const MAX_LONG_EDGE = 2400;
export const VARIANT_WIDTHS = [640, 1280, MAX_LONG_EDGE] as const;
/** Decompression-bomb guard: about 64 megapixels. */
const MAX_INPUT_PIXELS = 64_000_000;

const open = (input: Buffer) =>
  // rotate() applies the EXIF orientation. Sharp drops all metadata (EXIF, GPS, XMP) on output
  // unless withMetadata() is called, which we never do.
  sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" }).rotate();

/**
 * Re-encodes the upload as WebP: orientation applied, metadata stripped, long edge capped at
 * 2400px, plus smaller responsive variants and a 16px blur placeholder.
 * Throws if the bytes are not a decodable image.
 */
export const processImage: ImageProcessor = async (input: Buffer): Promise<ProcessedImage> => {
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
  return {
    variants,
    blurDataUrl: `data:image/webp;base64,${blur.toString("base64")}`,
    contentType: "image/webp",
    extension: "webp",
  };
};
