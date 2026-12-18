import { isIP } from "node:net";
import { z } from "zod";

/** Placeholder values from .env.example that must never reach production. */
export const PLACEHOLDER_SECRETS: readonly string[] = [
  "replace-with-openssl-rand-hex-32",
  "replace-with-another-openssl-rand-hex-32",
  "replace-with-openssl-rand-hex-16",
];

const boolish = z.enum(["true", "false", "1", "0"]).transform((v) => v === "true" || v === "1");

/**
 * Parsed TRUST_PROXY: `false` (trust no header), `true` (trust every X-Forwarded-For entry; dev and
 * test only), a positive hop count, or the addresses/CIDRs of the trusted proxies.
 */
export type TrustProxy = boolean | number | string[];

const TRUST_PROXY_FORMS =
  "use false, a hop count such as 1 (the number of proxies between the client and this API), " +
  "or a comma-separated list of proxy IPs or CIDRs";

function isIpOrCidr(entry: string): boolean {
  const [addr = "", prefix, ...rest] = entry.split("/");
  if (rest.length > 0) return false;
  const version = isIP(addr);
  if (version === 0) return false;
  if (prefix === undefined) return true;
  return /^\d{1,3}$/.test(prefix) && Number(prefix) <= (version === 4 ? 32 : 128);
}

const trustProxySetting = z
  .string()
  .optional()
  .transform((raw, ctx): TrustProxy => {
    const value = (raw ?? "").trim();
    if (value === "" || value === "false") return false;
    if (value === "true") return true;
    if (/^\d+$/.test(value)) {
      const hops = Number(value);
      if (hops >= 1 && Number.isSafeInteger(hops)) return hops;
    } else {
      const entries = value.split(",").map((entry) => entry.trim());
      if (entries.every(isIpOrCidr)) return entries;
    }
    ctx.addIssue({
      code: "custom",
      message: `invalid value "${value}": ${TRUST_PROXY_FORMS}`,
    });
    return z.NEVER;
  });

/**
 * Maps TRUST_PROXY to Fastify's `trustProxy` option. Fastify 5 treats a bare number as "trust
 * nothing" (it fails closed), so a hop count becomes a hop test instead: hop 0 is the socket peer
 * and hops 1..N-1 are the X-Forwarded-For entries counted from the right. Entries the client
 * prepended sit further left, so they are never reached.
 */
export function fastifyTrustProxy(
  value: TrustProxy,
): boolean | string[] | ((address: string, hop: number) => boolean) {
  if (typeof value === "number") return (_address, hop) => hop < value;
  return value;
}

/** Empty strings in a .env file mean "unset". */
const optionalString = z
  .string()
  .optional()
  .transform((v) => (v === undefined || v === "" ? undefined : v));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().min(1).default("0.0.0.0"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  TRUST_PROXY: trustProxySetting,

  /** Local SQLite file for the Node server and CLIs. The Cloudflare Worker uses its D1 binding (DB) instead. */
  DATABASE_URL: z
    .string()
    .regex(/^file:/, "DATABASE_URL must be a SQLite file URL, e.g. file:./data/dev.db")
    .default("file:./data/dev.db"),
  DATABASE_URL_TEST: optionalString,

  CORS_ORIGINS: z
    .string()
    .default("http://localhost:3000")
    .transform((v) =>
      v
        .split(",")
        .map((s) => s.trim().replace(/\/+$/, ""))
        .filter(Boolean),
    ),

  JWT_ACCESS_SECRET: z.string().min(1, "JWT_ACCESS_SECRET is required"),
  JWT_REFRESH_SECRET: z.string().min(1, "JWT_REFRESH_SECRET is required"),
  ACCESS_TOKEN_TTL: z
    .string()
    .regex(/^\d+[smhd]$/, "use a duration like 15m")
    .default("15m"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  COOKIE_SECURE: boolish.default(false),
  CSRF_SECRET: z.string().min(1, "CSRF_SECRET is required"),

  IP_HASH_SALT: z.string().min(1, "IP_HASH_SALT is required"),

  MAIL_PROVIDER: z.enum(["console", "resend", "smtp"]).default("console"),
  RESEND_API_KEY: optionalString,
  SMTP_HOST: optionalString,
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: optionalString,
  SMTP_PASS: optionalString,
  MAIL_FROM: optionalString,
  OWNER_NOTIFY_EMAIL: z.string().email().default("sumanthsumanth29060@gmail.com"),

  STORAGE_PROVIDER: z.enum(["local", "cloudinary", "r2"]).default("local"),
  UPLOAD_DIR: z.string().min(1).default("./uploads"),
  PUBLIC_UPLOAD_BASE_URL: z.string().url().default("http://localhost:4000/uploads"),
  CLOUDINARY_CLOUD_NAME: optionalString,
  CLOUDINARY_API_KEY: optionalString,
  CLOUDINARY_API_SECRET: optionalString,
  R2_ACCOUNT_ID: optionalString,
  R2_ACCESS_KEY_ID: optionalString,
  R2_SECRET_ACCESS_KEY: optionalString,
  R2_BUCKET: optionalString,
  R2_PUBLIC_BASE_URL: optionalString,
  /** Optional S3 endpoint override (local testing against an S3-compatible server). Default: R2 for the account. */
  R2_ENDPOINT: optionalString,

  FRONTEND_REVALIDATE_URL: z.string().url().default("http://localhost:3000/api/revalidate"),
  REVALIDATE_SECRET: z.string().min(1, "REVALIDATE_SECRET is required"),

  ENQUIRY_RETENTION_MONTHS: z.coerce.number().int().min(1).max(120).default(24),
  /** Requests per minute per IP across the whole API. Raise only for local end-to-end runs. */
  RATE_LIMIT_GLOBAL_MAX: z.coerce.number().int().min(10).max(100_000).default(100),

  CAPTCHA_PROVIDER: z.enum(["off", "turnstile", "hcaptcha"]).default("off"),
  CAPTCHA_SECRET: optionalString,
});

export type Env = z.infer<typeof schema>;

export class EnvError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(`Invalid environment configuration:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
    this.name = "EnvError";
    this.problems = problems;
  }
}

const MIN_SECRET_LENGTH = 32;

function productionProblems(env: Env): string[] {
  const problems: string[] = [];
  const secrets: Array<[string, string]> = [
    ["JWT_ACCESS_SECRET", env.JWT_ACCESS_SECRET],
    ["JWT_REFRESH_SECRET", env.JWT_REFRESH_SECRET],
    ["CSRF_SECRET", env.CSRF_SECRET],
    ["REVALIDATE_SECRET", env.REVALIDATE_SECRET],
  ];
  for (const [name, value] of secrets) {
    if (value.length < MIN_SECRET_LENGTH) {
      problems.push(`${name} must be at least ${MIN_SECRET_LENGTH} characters in production`);
    }
  }
  const all = [...secrets, ["IP_HASH_SALT", env.IP_HASH_SALT] as [string, string]];
  for (const [name, value] of all) {
    if (PLACEHOLDER_SECRETS.includes(value)) {
      problems.push(`${name} still has the .env.example placeholder value`);
    }
  }
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    problems.push("JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ");
  }
  if (!env.COOKIE_SECURE) problems.push("COOKIE_SECURE must be true in production");
  if (env.TRUST_PROXY === true) {
    problems.push(
      "TRUST_PROXY=true is not allowed in production: any client could choose the IP its rate limits " +
        "count it under. Set a hop count instead (TRUST_PROXY=1 behind one proxy, more if requests pass " +
        "through several), or a list of the proxy IPs",
    );
  }
  return problems;
}

function providerProblems(env: Env): string[] {
  const problems: string[] = [];
  if (env.MAIL_PROVIDER === "resend") {
    if (!env.RESEND_API_KEY) problems.push("RESEND_API_KEY is required when MAIL_PROVIDER=resend");
    if (!env.MAIL_FROM) problems.push("MAIL_FROM is required when MAIL_PROVIDER=resend");
  }
  if (env.MAIL_PROVIDER === "smtp") {
    if (!env.SMTP_HOST) problems.push("SMTP_HOST is required when MAIL_PROVIDER=smtp");
    if (!env.MAIL_FROM) problems.push("MAIL_FROM is required when MAIL_PROVIDER=smtp");
  }
  if (env.STORAGE_PROVIDER === "cloudinary") {
    for (const k of [
      "CLOUDINARY_CLOUD_NAME",
      "CLOUDINARY_API_KEY",
      "CLOUDINARY_API_SECRET",
    ] as const) {
      if (!env[k]) problems.push(`${k} is required when STORAGE_PROVIDER=cloudinary`);
    }
  }
  if (env.STORAGE_PROVIDER === "r2") {
    for (const k of [
      "R2_ACCOUNT_ID",
      "R2_ACCESS_KEY_ID",
      "R2_SECRET_ACCESS_KEY",
      "R2_BUCKET",
      "R2_PUBLIC_BASE_URL",
    ] as const) {
      if (!env[k]) problems.push(`${k} is required when STORAGE_PROVIDER=r2`);
    }
    if (env.R2_PUBLIC_BASE_URL && !/^https?:\/\/[^/]+/.test(env.R2_PUBLIC_BASE_URL)) {
      problems.push("R2_PUBLIC_BASE_URL must be an http(s) URL");
    }
  }
  if (env.CAPTCHA_PROVIDER !== "off" && !env.CAPTCHA_SECRET) {
    problems.push("CAPTCHA_SECRET is required when CAPTCHA_PROVIDER is not off");
  }
  return problems;
}

/** Pure: parses and validates a variable map. Throws EnvError listing every problem. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    throw new EnvError(
      parsed.error.issues.map((i) => `${i.path.join(".") || "env"}: ${i.message}`),
    );
  }
  const env = parsed.data;
  const problems = [
    ...providerProblems(env),
    ...(env.NODE_ENV === "production" ? productionProblems(env) : []),
  ];
  if (problems.length > 0) throw new EnvError(problems);
  return env;
}
