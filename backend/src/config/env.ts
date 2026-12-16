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
  /** Set to "1" by Vercel in builds and at runtime. Never set it by hand. */
  VERCEL: optionalString,
  /** Maximum connections in the pg pool. Defaults to 2 on Vercel (one function instance each), 10 elsewhere. */
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).optional(),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DATABASE_URL_TEST: optionalString,
  /** Direct (non-pooled) Neon URL. Read by the Prisma CLI only (migrations), never by the server. */
  DIRECT_DATABASE_URL: optionalString,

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

  STORAGE_PROVIDER: z.enum(["local", "cloudinary", "vercel-blob"]).default("local"),
  UPLOAD_DIR: z.string().min(1).default("./uploads"),
  PUBLIC_UPLOAD_BASE_URL: z.string().url().default("http://localhost:4000/uploads"),
  CLOUDINARY_CLOUD_NAME: optionalString,
  CLOUDINARY_API_KEY: optionalString,
  CLOUDINARY_API_SECRET: optionalString,
  BLOB_READ_WRITE_TOKEN: optionalString,

  /** Bearer secret Vercel Cron sends to /internal/cron/*. At least 16 characters. */
  CRON_SECRET: optionalString,
  /** Set to false to turn off the in-process daily retention timer (Vercel uses Cron instead). */
  RETENTION_TIMER: boolish.default(true),

  FRONTEND_REVALIDATE_URL: z.string().url().default("http://localhost:3000/api/revalidate"),
  REVALIDATE_SECRET: z.string().min(1, "REVALIDATE_SECRET is required"),

  ENQUIRY_RETENTION_MONTHS: z.coerce.number().int().min(1).max(120).default(24),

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
const MIN_CRON_SECRET_LENGTH = 16;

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
  if (env.VERCEL && !env.CRON_SECRET) {
    problems.push("CRON_SECRET is required in production on Vercel (the retention cron needs it)");
  }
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
  if (env.STORAGE_PROVIDER === "vercel-blob" && !env.BLOB_READ_WRITE_TOKEN) {
    problems.push("BLOB_READ_WRITE_TOKEN is required when STORAGE_PROVIDER=vercel-blob");
  }
  if (env.STORAGE_PROVIDER === "local" && env.VERCEL) {
    problems.push(
      "STORAGE_PROVIDER=local cannot be used on Vercel (the filesystem is not persistent); use vercel-blob or cloudinary",
    );
  }
  if (env.CRON_SECRET !== undefined && env.CRON_SECRET.length < MIN_CRON_SECRET_LENGTH) {
    problems.push(`CRON_SECRET must be at least ${MIN_CRON_SECRET_LENGTH} characters`);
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
