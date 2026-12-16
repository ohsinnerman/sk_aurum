import type { Env } from "../../config/env.js";
import { CloudinaryStorage } from "./cloudinary.js";
import { LocalStorage } from "./local.js";
import type { StorageProvider } from "./types.js";

export type { StorageProvider, StoredObject, PutOptions } from "./types.js";
export { LocalStorage } from "./local.js";
export { MemoryStorage } from "./memory.js";
export { CloudinaryStorage, signCloudinaryParams } from "./cloudinary.js";

export function createStorage(env: Env): StorageProvider {
  if (env.STORAGE_PROVIDER === "cloudinary") {
    return new CloudinaryStorage({
      cloudName: env.CLOUDINARY_CLOUD_NAME ?? "",
      apiKey: env.CLOUDINARY_API_KEY ?? "",
      apiSecret: env.CLOUDINARY_API_SECRET ?? "",
    });
  }
  return new LocalStorage(env.UPLOAD_DIR, env.PUBLIC_UPLOAD_BASE_URL);
}
