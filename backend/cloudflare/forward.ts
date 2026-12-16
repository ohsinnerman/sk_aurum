/** Pure helpers for the API Worker (no Workers-only imports, so they run under Vitest). */
/** Every setting the API reads (see backend/.env.example). Only keys that are set are forwarded. */
const API_ENV_KEYS = [
  "NODE_ENV",
  "LOG_LEVEL",
  "TRUST_PROXY",
  "DATABASE_URL",
  "CORS_ORIGINS",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "ACCESS_TOKEN_TTL",
  "REFRESH_TOKEN_TTL_DAYS",
  "COOKIE_SECURE",
  "CSRF_SECRET",
  "IP_HASH_SALT",
  "MAIL_PROVIDER",
  "RESEND_API_KEY",
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "MAIL_FROM",
  "OWNER_NOTIFY_EMAIL",
  "STORAGE_PROVIDER",
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
  "R2_PUBLIC_BASE_URL",
  "FRONTEND_REVALIDATE_URL",
  "REVALIDATE_SECRET",
  "ENQUIRY_RETENTION_MONTHS",
  "CAPTCHA_PROVIDER",
  "CAPTCHA_SECRET",
] as const;

export type ApiEnvKey = (typeof API_ENV_KEYS)[number];

export function containerEnv(env: Partial<Record<string, unknown>>): Record<string, string> {
  const out: Record<string, string> = { PORT: "4000", HOST: "0.0.0.0" };
  for (const key of API_ENV_KEYS) {
    const value = env[key];
    if (typeof value === "string" && value !== "") out[key] = value;
  }
  return out;
}

/** Rebuilds the request with forwarding headers the API can trust. */
export function forwardRequest(request: Request): Request {
  const headers = new Headers(request.headers);
  headers.delete("x-forwarded-for");
  headers.delete("forwarded");
  const ip = request.headers.get("cf-connecting-ip");
  if (ip) headers.set("x-forwarded-for", ip);
  headers.set("x-forwarded-proto", new URL(request.url).protocol.replace(":", ""));
  return new Request(request, { headers });
}
