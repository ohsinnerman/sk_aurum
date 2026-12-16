import { describe, expect, it } from "vitest";
import { EnvError, loadEnv } from "./env.js";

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
    expect(env.TRUST_PROXY).toBe(true);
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
