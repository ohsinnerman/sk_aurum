import { describe, expect, it } from "vitest";
import { containerEnv, forwardRequest } from "./forward.js";

describe("API Worker helpers", () => {
  it("forwards only known, non-empty API settings plus port and host", () => {
    const env = containerEnv({
      DATABASE_URL: "postgresql://x",
      JWT_ACCESS_SECRET: "a",
      RESEND_API_KEY: "",
      API: {},
      SOMETHING_ELSE: "nope",
    });
    expect(env).toEqual({
      PORT: "4000",
      HOST: "0.0.0.0",
      DATABASE_URL: "postgresql://x",
      JWT_ACCESS_SECRET: "a",
    });
  });

  it("replaces a spoofed X-Forwarded-For with Cloudflare's client IP", () => {
    const req = new Request("https://api.example.com/api/v1/enquiries", {
      method: "POST",
      headers: {
        "x-forwarded-for": "1.2.3.4",
        forwarded: "for=1.2.3.4",
        "cf-connecting-ip": "203.0.113.7",
        cookie: "ska_at=t",
      },
      body: "{}",
    });
    const out = forwardRequest(req);
    expect(out.headers.get("x-forwarded-for")).toBe("203.0.113.7");
    expect(out.headers.get("forwarded")).toBeNull();
    expect(out.headers.get("x-forwarded-proto")).toBe("https");
    expect(out.headers.get("cookie")).toBe("ska_at=t");
    expect(out.method).toBe("POST");
  });

  it("drops X-Forwarded-For entirely when Cloudflare gave no client IP", () => {
    const out = forwardRequest(
      new Request("http://localhost/x", { headers: { "x-forwarded-for": "1.2.3.4" } }),
    );
    expect(out.headers.get("x-forwarded-for")).toBeNull();
  });
});
