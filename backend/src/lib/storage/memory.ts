import { randomBytes } from "node:crypto";
import type { PutOptions, StorageProvider, StoredObject } from "./types.js";

/** Test adapter: keeps objects in a Map and can be switched into failure mode. */
export class MemoryStorage implements StorageProvider {
  readonly objects = new Map<string, { buffer: Buffer; contentType: string }>();
  failWith: Error | null = null;

  constructor(private readonly baseUrl = "http://localhost:4000/uploads") {}

  async put(buffer: Buffer, opts: PutOptions): Promise<StoredObject> {
    if (this.failWith) throw this.failWith;
    const key = `${randomBytes(16).toString("hex")}.${opts.extension}`;
    this.objects.set(key, { buffer, contentType: opts.contentType });
    return { key, url: `${this.baseUrl}/${key}` };
  }

  async delete(key: string): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.objects.delete(key);
  }

  setFailing(failing: boolean | Error): void {
    this.failWith =
      failing === false ? null : failing === true ? new Error("storage down") : failing;
  }
}
