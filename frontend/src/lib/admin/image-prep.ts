/**
 * Prepares a photo in the browser before upload: applies the camera's EXIF rotation, scales the longest side down to
 * MAX_EDGE and re-encodes it (WebP, or JPEG where the browser cannot encode WebP). Re-encoding also drops EXIF/GPS
 * metadata. The API on Cloudflare Workers stores images as uploaded (it cannot resize), so this is what keeps the
 * site's photos a sensible size. If the browser cannot decode the file, the original is sent and the server decides.
 */
export const MAX_EDGE = 2400;
const QUALITY = 0.86;

export function fitWithin(
  width: number,
  height: number,
  max = MAX_EDGE,
): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function baseName(name: string): string {
  const dot = name.lastIndexOf(".");
  return (dot > 0 ? name.slice(0, dot) : name) || "image";
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

export async function prepareImage(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);

    let blob = await toBlob(canvas, "image/webp");
    // Safari ignores the WebP request and returns PNG: use JPEG there for photos, PNG for PNG sources (transparency).
    if (!blob || blob.type !== "image/webp") {
      blob = await toBlob(canvas, file.type === "image/png" ? "image/png" : "image/jpeg");
    }
    if (!blob || blob.size === 0) return file;
    const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
    return new File([blob], `${baseName(file.name)}.${ext}`, {
      type: blob.type,
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    bitmap.close();
  }
}
