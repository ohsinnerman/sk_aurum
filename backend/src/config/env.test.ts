import { describe, expect, it } from "vitest";
import { EnvError, fastifyTrustProxy, loadEnv } from "./env.js";

const base = {
  DATABASE_URL: "postgresql://postgres@localhost:5432/skaurum",
  JWT_ACCESS_SECRET: "a".repeat(40),
  JWT_REFRESH_SECRET: "b".repeat(40),
  CSRF_SECRET: "c".repeat(40),
  IP_HASH_SALT: "salt-value",
  REVALIDATE_SECRET: "d".repeat(40),
};

const prod = { ...base, NODE_ENV: "production", COOKIE_SECURE: "true" };

function problems(source: Record<string, string | undefined>): string[] {
  try {
    loadEnv(source);
  } catch (e) {
    expect(e).toBeInstanceOf(EnvError);
    return (e as EnvError).problems;
  }
  throw new Error("expected loadEnv to throw");
}

describe("loadEnv", () => {
  it("parses a minimal valid environment and applies defaults", () => {
    const env = loadEnv(base);
    expect(env.NODE_ENV).toBe("development");
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual(["http://localhost:3000"]);
    expect(env.COOKIE_SECURE).toBe(false);
    expect(env.ENQUIRY_RETENTION_MONTHS).toBe(24);
    expect(env.MAIL_PROVIDER).toBe("console");
    expect(env.TRUST_PROXY).toBe(false);
  });

  it("parses CORS_ORIGINS into a trimmed list without trailing slashes", () => {
    const env = loadEnv({ ...base, CORS_ORIGINS: " https://a.example/ , https://b.example,," });
    expect(env.CORS_ORIGINS).toEqual(["https://a.example", "https://b.example"]);
  });

  it("treats empty strings as unset and coerces numbers and booleans", () => {
    const env = loadEnv({
      ...base,
      PORT: "5001",
      RESEND_API_KEY: "",
      COOKIE_SECURE: "true",
      TRUST_PROXY: "1",
    });
    expect(env.PORT).toBe(5001);
    expect(env.RESEND_API_KEY).toBeUndefined();
    expect(env.COOKIE_SECURE).toBe(true);
    expect(env.TRUST_PROXY).toBe(1);
  });

  describe("TRUST_PROXY", () => {
    const trust = (value: string | undefined) =>
      loadEnv({ ...base, TRUST_PROXY: value }).TRUST_PROXY;

    it("parses false, unset and empty as no proxy trust", () => {
      expect(trust(undefined)).toBe(false);
      expect(trust("")).toBe(false);
      expect(trust("false")).toBe(false);
    });

    it("parses a positive hop count", () => {
      expect(trust("1")).toBe(1);
      expect(trust("2")).toBe(2);
    });

    it("parses a comma-separated list of IPs and CIDRs", () => {
      expect(trust("10.0.0.1, 192.168.0.0/16 ,2001:db8::/32")).toEqual([
        "10.0.0.1",
        "192.168.0.0/16",
        "2001:db8::/32",
      ]);
    });

    it("accepts true outside production (the server logs a warning)", () => {
      expect(trust("true")).toBe(true);
    });

    it("rejects true in production and names the hop-count fix", () => {
      const list = problems({ ...prod, TRUST_PROXY: "true" }).join();
      expect(list).toContain("TRUST_PROXY=true is not allowed in production");
      expect(list).toContain("TRUST_PROXY=1");
    });

    it.each(["0", "-1", "abc", "1.2.3", "10.0.0.1,", "10.0.0.1/33", "10.0.0.1/8/8"])(
      "rejects %j",
      (value) => {
        expect(problems({ ...base, TRUST_PROXY: value }).join()).toContain("TRUST_PROXY");
      },
    );
  });

  it("maps a hop count to a hop test that trusts only the socket peer and the next hops", () => {
    const trustFn = fastifyTrustProxy(1);
    expect(typeof trustFn).toBe("function");
    if (typeof trustFn !== "function") return;
    expect(trustFn("127.0.0.1", 0)).toBe(true);
    expect(trustFn("203.0.113.7", 1)).toBe(false);
  });

  it("is pure: it reads only the source it is given", () => {
    expect(() => loadEnv({})).toThrow(EnvError);
  });

  it("lists every missing variable in one readable error", () => {
    const list = problems({});
    expect(list.join("\n")).toContain("DATABASE_URL");
    expect(list.join("\n")).toContain("JWT_ACCESS_SECRET");
    expect(list.join("\n")).toContain("REVALIDATE_SECRET");
    expect(() => loadEnv({})).toThrow(/Invalid environment configuration/);
  });

  it("rejects out-of-range and malformed values", () => {
    expect(problems({ ...base, PORT: "70000" }).join()).toContain("PORT");
    expect(problems({ ...base, NODE_ENV: "staging" }).join()).toContain("NODE_ENV");
    expect(problems({ ...base, ACCESS_TOKEN_TTL: "soon" }).join()).toContain("ACCESS_TOKEN_TTL");
    expect(problems({ ...base, COOKIE_SECURE: "yes" }).join()).toContain("COOKIE_SECURE");
  });

  it("requires provider credentials for the chosen providers", () => {
    expect(problems({ ...base, MAIL_PROVIDER: "resend" }).join()).toContain("RESEND_API_KEY");
    expect(problems({ ...base, MAIL_PROVIDER: "smtp" }).join()).toContain("SMTP_HOST");
    expect(problems({ ...base, STORAGE_PROVIDER: "cloudinary" }).join()).toContain(
      "CLOUDINARY_CLOUD_NAME",
    );
    const r2 = problems({ ...base, STORAGE_PROVIDER: "r2" }).join();
    for (const k of [
      "R2_ACCOUNT_ID",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
      "R2_BUCKET",
      "R2_PUBLIC_BASE_URL",
    ]) {
      expect(r2).toContain(k);
    }
    expect(
      problems({
        ...base,
        STORAGE_PROVIDER: "r2",
        R2_ACCOUNT_ID: "a",
        R2_ACCESS_KEY_ID: "k",
        R2_SECRET_ACCESS_KEY: "s",
        R2_BUCKET: "b",
        R2_PUBLIC_BASE_URL: "media.example.com",
      }).join(),
    ).toContain("R2_PUBLIC_BASE_URL must be an http(s) URL");
    expect(problems({ ...base, CAPTCHA_PROVIDER: "turnstile" }).join()).toContain("CAPTCHA_SECRET");
    const ok = loadEnv({
      ...base,
      MAIL_PROVIDER: "smtp",
      SMTP_HOST: "smtp.example.com",
      MAIL_FROM: "a@b.co",
    });
    expect(ok.SMTP_HOST).toBe("smtp.example.com");
  });

  describe("production", () => {
    it("accepts strong secrets with COOKIE_SECURE=true", () => {
      expect(loadEnv(prod).NODE_ENV).toBe("production");
    });

    it("rejects secrets shorter than 32 characters", () => {
      const list = problems({ ...prod, JWT_ACCESS_SECRET: "short", CSRF_SECRET: "x".repeat(31) });
      expect(list.join()).toContain("JWT_ACCESS_SECRET must be at least 32");
      expect(list.join()).toContain("CSRF_SECRET must be at least 32");
    });

    it("rejects the .env.example placeholders", () => {
      const list = problems({
        ...prod,
        JWT_REFRESH_SECRET: "replace-with-another-openssl-rand-hex-32",
        IP_HASH_SALT: "replace-with-openssl-rand-hex-16",
      });
      expect(list.join()).toContain("JWT_REFRESH_SECRET still has the .env.example placeholder");
      expect(list.join()).toContain("IP_HASH_SALT still has the .env.example placeholder");
    });

    it("rejects identical access and refresh secrets", () => {
      expect(problems({ ...prod, JWT_REFRESH_SECRET: base.JWT_ACCESS_SECRET }).join()).toContain(
        "must differ",
      );
    });

    it("requires COOKIE_SECURE=true", () => {
      expect(problems({ ...prod, COOKIE_SECURE: "false" }).join()).toContain(
        "COOKIE_SECURE must be true",
      );
    });

    it("allows weak secrets outside production", () => {
      expect(loadEnv({ ...base, JWT_ACCESS_SECRET: "x" }).JWT_ACCESS_SECRET).toBe("x");
    });
  });
});
