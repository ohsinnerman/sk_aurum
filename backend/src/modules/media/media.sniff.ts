/** Image types the API accepts, identified from the leading bytes. Shared by the sharp and Workers pipelines. */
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

export interface ProcessedVariant {
  width: number;
  height: number;
  buffer: Buffer;
}

export interface ProcessedImage {
  /** Ascending by width. The last entry is the primary (largest) image. */
  variants: ProcessedVariant[];
  blurDataUrl: string;
  /** MIME type and file extension of every variant. */
  contentType: string;
  extension: string;
}

/** Turns an upload into stored variants. Throws if the bytes are not a usable image. */
export type ImageProcessor = (input: Buffer) => Promise<ProcessedImage>;
