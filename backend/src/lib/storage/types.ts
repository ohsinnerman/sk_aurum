export interface PutOptions {
  /** e.g. "image/webp" */
  contentType: string;
  /** without the dot, e.g. "webp" */
  extension: string;
}

export interface StoredObject {
  /** Storage key (file name or Cloudinary public id). Pass back to delete(). */
  key: string;
  /** Absolute public URL. */
  url: string;
}

export interface StorageProvider {
  put(buffer: Buffer, opts: PutOptions): Promise<StoredObject>;
  delete(key: string): Promise<void>;
}
