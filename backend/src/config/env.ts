import { z } from "zod";

/** Placeholder values from .env.example that must never reach production. */
export const PLACEHOLDER_SECRETS: readonly string[] = [
  "replace-with-openssl-rand-hex-32",
  "replace-with-another-openssl-rand-hex-32",
  "replace-with-openssl-rand-hex-16",
];

const boolish = z.enum(["true", "false", "1", "0"]).transform((v) => v === "true" || v === "1");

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
  TRUST_PROXY: boolish.default(false),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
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

  STORAGE_PROVIDER: z.enum(["local", "cloudinary"]).default("local"),
  UPLOAD_DIR: z.string().min(1).default("./uploads"),
  PUBLIC_UPLOAD_BASE_URL: z.string().url().default("http://localhost:4000/uploads"),
  CLOUDINARY_CLOUD_NAME: optionalString,
  CLOUDINARY_API_KEY: optionalString,
  CLOUDINARY_API_SECRET: optionalString,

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
