import { randomBytes } from "node:crypto";
import { del as blobDel, put as blobPut } from "@vercel/blob";
import type { PutOptions, StorageProvider, StoredObject } from "./types.js";

const SAFE_EXT = /^[a-z0-9]{1,8}$/;

export interface VercelBlobOptions {
  token: string;
  /** Injected for tests. */
  putImpl?: typeof blobPut;
  delImpl?: typeof blobDel;
}

/** Public Vercel Blob store. Pathnames are random and unguessable; the key is the blob URL. */
export class VercelBlobStorage implements StorageProvider {
  private readonly putImpl: typeof blobPut;
  private readonly delImpl: typeof blobDel;

  constructor(private readonly opts: VercelBlobOptions) {
    this.putImpl = opts.putImpl ?? blobPut;
    this.delImpl = opts.delImpl ?? blobDel;
  }

  async put(buffer: Buffer, opts: PutOptions): Promise<StoredObject> {
    const ext = opts.extension.toLowerCase();
    if (!SAFE_EXT.test(ext)) throw new Error("Invalid file extension");
    const pathname = `media/${randomBytes(16).toString("hex")}.${ext}`;
    const blob = await this.putImpl(pathname, buffer, {
      access: "public",
      contentType: opts.contentType,
      addRandomSuffix: false,
      token: this.opts.token,
    });
    return { key: blob.url, url: blob.url };
  }

  async delete(key: string): Promise<void> {
    await this.delImpl(key, { token: this.opts.token });
  }
}
