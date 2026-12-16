export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"] as const;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALT_MAX = 300;

export interface UploadCheck {
  ok: boolean;
  fileError: string | null;
  altError: string | null;
}

/** Client-side mirror of the server rules: type, 5 MB, and alt text required. The server re-checks everything. */
export function validateUpload(file: File | null, alt: string): UploadCheck {
  let fileError: string | null = null;
  let altError: string | null = null;
  if (!file) {
    fileError = "Choose an image to upload.";
  } else if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    fileError = "Only JPEG, PNG, WebP or AVIF images can be uploaded.";
  } else if (file.size > MAX_UPLOAD_BYTES) {
    fileError = `This image is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 5 MB.`;
  } else if (file.size === 0) {
    fileError = "This file is empty.";
  }
  const trimmed = alt.trim();
  if (trimmed === "") altError = "Describe the image in a few words. Alt text is required.";
  else if (trimmed.length > ALT_MAX) altError = `Keep alt text under ${ALT_MAX} characters.`;
  return { ok: !fileError && !altError, fileError, altError };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
