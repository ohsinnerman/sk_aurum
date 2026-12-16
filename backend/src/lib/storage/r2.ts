import { randomBytes } from "node:crypto";
import { AwsClient } from "aws4fetch";
import type { PutOptions, StorageProvider, StoredObject } from "./types.js";

export interface R2Options {
  /** Cloudflare account id (dashboard sidebar). */
  accountId: string;
  /** R2 API token credentials (R2 → Manage API tokens → Object Read & Write, scoped to the bucket). */
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Public origin serving the bucket: a custom domain or the bucket's r2.dev URL, without a trailing slash. */
  publicBaseUrl: string;
  folder?: string;
  /** Overrides the S3 endpoint (tests). Defaults to https://<accountId>.r2.cloudflarestorage.com */
  endpoint?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Cloudflare R2 through its S3-compatible API, signed with SigV4 (aws4fetch, no AWS SDK).
 * Objects are immutable (random names), so they are cached for a year.
 */
export class R2Storage implements StorageProvider {
  private readonly client: AwsClient;
  private readonly fetchImpl: typeof fetch;
  private readonly endpoint: string;
  private readonly base: string;
  private readonly folder: string;

  constructor(private readonly opts: R2Options) {
    this.client = new AwsClient({
      accessKeyId: opts.accessKeyId,
      secretAccessKey: opts.secretAccessKey,
      service: "s3",
      region: "auto",
    });
    // Wrapped: Workers throw "Illegal invocation" when the global fetch is called as a method of another object.
    this.fetchImpl = opts.fetchImpl ?? ((input, init) => fetch(input, init));
    this.endpoint = (opts.endpoint ?? `https://${opts.accountId}.r2.cloudflarestorage.com`).replace(
      /\/+$/,
      "",
    );
    this.base = opts.publicBaseUrl.replace(/\/+$/, "");
    this.folder = opts.folder ?? "media";
  }

  private objectUrl(key: string): string {
    const path = key.split("/").map(encodeURIComponent).join("/");
    return `${this.endpoint}/${encodeURIComponent(this.opts.bucket)}/${path}`;
  }

  /** Signs with SigV4, then sends once (no hidden retries: the admin sees a failure and can retry). */
  private async send(url: string, init: RequestInit): Promise<Response> {
    return this.fetchImpl(await this.client.sign(url, init));
  }

  async put(buffer: Buffer, opts: PutOptions): Promise<StoredObject> {
    const key = `${this.folder}/${randomBytes(16).toString("hex")}.${opts.extension}`;
    const res = await this.send(this.objectUrl(key), {
      method: "PUT",
      body: new Uint8Array(buffer),
      headers: {
        "content-type": opts.contentType,
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
    if (!res.ok) throw new Error(`R2 upload failed with HTTP ${res.status}`);
    return { key, url: `${this.base}/${key}` };
  }

  async delete(key: string): Promise<void> {
    const res = await this.send(this.objectUrl(key), { method: "DELETE" });
    // S3 DELETE is idempotent: 204 for deleted or already absent.
    if (!res.ok && res.status !== 404) throw new Error(`R2 delete failed with HTTP ${res.status}`);
  }
}
