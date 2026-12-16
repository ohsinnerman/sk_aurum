import type { MediaAsset } from "../../generated/prisma/client.js";

export interface StoredVariant {
  width: number;
  height: number;
  url: string;
  key: string;
}

/** The public Media shape from docs/API_CONTRACT.md. */
export function toPublicMedia(
  m: Pick<MediaAsset, "id" | "url" | "alt" | "width" | "height" | "blurDataUrl">,
) {
  return {
    id: m.id,
    url: m.url,
    alt: m.alt,
    width: m.width,
    height: m.height,
    blurDataUrl: m.blurDataUrl,
  };
}

export function readVariants(value: unknown): StoredVariant[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is StoredVariant =>
      typeof v === "object" &&
      v !== null &&
      typeof (v as StoredVariant).url === "string" &&
      typeof (v as StoredVariant).key === "string" &&
      typeof (v as StoredVariant).width === "number" &&
      typeof (v as StoredVariant).height === "number",
  );
}

export function toAdminMedia(m: MediaAsset) {
  return {
    ...toPublicMedia(m),
    mimeType: m.mimeType,
    bytes: m.bytes,
    variants: readVariants(m.variants).map(({ width, height, url }) => ({ width, height, url })),
    createdAt: m.createdAt.toISOString(),
  };
}
