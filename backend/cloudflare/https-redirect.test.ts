import { describe, expect, it } from "vitest";
import { httpsRedirect } from "./https-redirect.js";

describe("httpsRedirect", () => {
  it("sends plain HTTP to the same URL over HTTPS, keeping path, query and method (308)", () => {
    const res = httpsRedirect(
      new Request("http://api.example.com/api/v1/admin/auth/login?x=1", { method: "POST" }),
    );
    expect(res?.status).toBe(308);
    expect(res?.headers.get("location")).toBe(
      "https://api.example.com/api/v1/admin/auth/login?x=1",
    );
  });

  it("leaves HTTPS alone", () => {
    expect(httpsRedirect(new Request("https://api.example.com/api/v1/health"))).toBeNull();
  });

  it("leaves local development alone", () => {
    for (const host of ["localhost:8787", "127.0.0.1:8787", "[::1]:8787"]) {
      expect(httpsRedirect(new Request(`http://${host}/api/v1/health`))).toBeNull();
    }
  });
});
