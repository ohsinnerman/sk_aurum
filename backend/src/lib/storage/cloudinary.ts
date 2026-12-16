import { createHash, randomBytes } from "node:crypto";
import type { PutOptions, StorageProvider, StoredObject } from "./types.js";

export interface CloudinaryOptions {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder?: string;
  fetchImpl?: typeof fetch;
  /** Injected for tests so the signature is deterministic. */
  nowSeconds?: () => number;
}

/** Signs a parameter set per https://cloudinary.com/documentation/authentication_signatures */
export function signCloudinaryParams(params: Record<string, string>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(`${toSign}${apiSecret}`).digest("hex");
}

/** Signed upload through the Cloudinary REST API using fetch (no SDK). */
export class CloudinaryStorage implements StorageProvider {
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;
  private readonly folder: string;

  constructor(private readonly opts: CloudinaryOptions) {
    // Wrapped: Workers throw "Illegal invocation" when the global fetch is called as a method of another object.
    this.fetchImpl = opts.fetchImpl ?? ((input, init) => fetch(input, init));
    this.now = opts.nowSeconds ?? (() => Math.floor(Date.now() / 1000));
    this.folder = opts.folder ?? "sk-aurum";
  }

  private endpoint(action: "upload" | "destroy"): string {
    return `https://api.cloudinary.com/v1_1/${this.opts.cloudName}/image/${action}`;
  }

  async put(buffer: Buffer, opts: PutOptions): Promise<StoredObject> {
    const timestamp = String(this.now());
    const publicId = `${this.folder}/${randomBytes(16).toString("hex")}`;
    const signed = { public_id: publicId, timestamp };
    const form = new FormData();
    form.set(
      "file",
      new Blob([new Uint8Array(buffer)], { type: opts.contentType }),
      `upload.${opts.extension}`,
    );
    form.set("public_id", publicId);
    form.set("timestamp", timestamp);
    form.set("api_key", this.opts.apiKey);
    form.set("signature", signCloudinaryParams(signed, this.opts.apiSecret));

    const res = await this.fetchImpl(this.endpoint("upload"), { method: "POST", body: form });
    if (!res.ok) throw new Error(`Cloudinary upload failed with HTTP ${res.status}`);
    const body = (await res.json()) as { public_id?: string; secure_url?: string };
    if (!body.public_id || !body.secure_url)
      throw new Error("Cloudinary returned an unexpected response");
    return { key: body.public_id, url: body.secure_url };
  }

  async delete(key: string): Promise<void> {
    const timestamp = String(this.now());
    const body = new URLSearchParams({
      public_id: key,
      timestamp,
      api_key: this.opts.apiKey,
      signature: signCloudinaryParams({ public_id: key, timestamp }, this.opts.apiSecret),
    });
    const res = await this.fetchImpl(this.endpoint("destroy"), { method: "POST", body });
    if (!res.ok) throw new Error(`Cloudinary delete failed with HTTP ${res.status}`);
  }
}
