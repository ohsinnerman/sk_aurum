import type { Env } from "../../config/env.js";
import { CloudinaryStorage } from "./cloudinary.js";
import { LocalStorage } from "./local.js";
import { R2Storage } from "./r2.js";
import type { StorageProvider } from "./types.js";

export type { StorageProvider, StoredObject, PutOptions } from "./types.js";
export { LocalStorage } from "./local.js";
export { MemoryStorage } from "./memory.js";
export { CloudinaryStorage, signCloudinaryParams } from "./cloudinary.js";
export { R2Storage } from "./r2.js";

export function createStorage(env: Env): StorageProvider {
  if (env.STORAGE_PROVIDER === "cloudinary") {
    return new CloudinaryStorage({
      cloudName: env.CLOUDINARY_CLOUD_NAME ?? "",
      apiKey: env.CLOUDINARY_API_KEY ?? "",
      apiSecret: env.CLOUDINARY_API_SECRET ?? "",
    });
  }
  if (env.STORAGE_PROVIDER === "r2") {
    return new R2Storage({
      accountId: env.R2_ACCOUNT_ID ?? "",
      accessKeyId: env.R2_ACCESS_KEY_ID ?? "",
      secretAccessKey: env.R2_SECRET_ACCESS_KEY ?? "",
      bucket: env.R2_BUCKET ?? "",
      publicBaseUrl: env.R2_PUBLIC_BASE_URL ?? "",
      endpoint: env.R2_ENDPOINT,
    });
  }
  return new LocalStorage(env.UPLOAD_DIR, env.PUBLIC_UPLOAD_BASE_URL);
}
