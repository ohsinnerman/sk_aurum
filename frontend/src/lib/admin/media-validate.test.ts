import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_BYTES, validateUpload } from "./media-validate";

const file = (type: string, size = 1000, name = "a.png") =>
  new File([new Uint8Array(size)], name, { type });

describe("validateUpload", () => {
  it("accepts a small png with alt text", () => {
    expect(validateUpload(file("image/png"), "A steel kettle on a counter").ok).toBe(true);
  });
  it.each(["image/jpeg", "image/webp", "image/avif"])("accepts %s", (t) => {
    expect(validateUpload(file(t), "alt").ok).toBe(true);
  });
  it("requires alt text, even whitespace-only", () => {
    expect(validateUpload(file("image/png"), "").altError).toMatch(/required/i);
    expect(validateUpload(file("image/png"), "   ").ok).toBe(false);
  });
  it("rejects other types", () => {
    for (const t of ["image/gif", "image/svg+xml", "application/pdf", ""]) {
      const r = validateUpload(file(t), "alt");
      expect(r.ok).toBe(false);
      expect(r.fileError).toMatch(/JPEG, PNG, WebP or AVIF/);
    }
  });
  it("rejects files over 5 MB and accepts exactly 5 MB", () => {
    const big = validateUpload(file("image/png", MAX_UPLOAD_BYTES + 1), "alt");
    expect(big.ok).toBe(false);
    expect(big.fileError).toMatch(/5 MB/);
    expect(validateUpload(file("image/png", MAX_UPLOAD_BYTES), "alt").ok).toBe(true);
  });
  it("rejects no file and empty files", () => {
    expect(validateUpload(null, "alt").fileError).toMatch(/choose/i);
    expect(validateUpload(file("image/png", 0), "alt").ok).toBe(false);
  });
  it("limits alt length", () => {
    expect(validateUpload(file("image/png"), "x".repeat(301)).altError).toMatch(/300/);
  });
});
