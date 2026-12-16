/**
 * Typed fetch wrapper for the admin API.
 *
 * Always calls the API SAME-ORIGIN (`/api/v1/admin/...`, proxied by the rewrite in next.config.ts) with
 * `credentials: "same-origin"`, because the SameSite=Lax session cookies are not sent cross-site.
 *
 * - JSON in, JSON out; errors from the `{ error: { code, message, details } }` envelope become `AdminApiError`.
 * - Writes send the double-submit CSRF token (cookie `ska_csrf`) in the `x-csrf-token` header.
 * - On 401 it tries `POST /admin/auth/refresh` once, then retries the request; if that also fails it redirects to /admin/login.
 */

import type { Paged } from "./types";

export const API_BASE = "/api/v1";
export const CSRF_COOKIE = "ska_csrf";
export const CSRF_HEADER = "x-csrf-token";
export const LOGIN_PATH = "/admin/login";

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "ACCOUNT_LOCKED"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "UNAVAILABLE"
  | "NETWORK_ERROR"
  | "INTERNAL"
  | (string & {});

export class AdminApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details: unknown;
  /** Seconds from the Retry-After header, when present. */
  readonly retryAfterSeconds: number | null;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    details?: unknown,
    retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }

  /** Field-level messages from a validation error, keyed by dotted path. */
  get fieldErrors(): Record<string, string> {
    return flattenDetails(this.details);
  }
}

export function flattenDetails(details: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  const add = (field: unknown, message: unknown) => {
    if (typeof message !== "string") return;
    const key = Array.isArray(field) ? field.join(".") : typeof field === "string" ? field : null;
    if (key && !(key in out)) out[key] = message;
  };
  if (Array.isArray(details)) {
    for (const d of details) {
      if (d && typeof d === "object") {
        const o = d as Record<string, unknown>;
        add(o.path ?? o.field, o.message);
      }
    }
  } else if (details && typeof details === "object") {
    const o = details as Record<string, unknown>;
    const nested = (o.fieldErrors ?? o.fields ?? o) as Record<string, unknown>;
    for (const [k, v] of Object.entries(nested)) add(k, Array.isArray(v) ? v[0] : v);
  }
  return out;
}

/** Reads a cookie from `document.cookie` (the CSRF cookie is not httpOnly by design). */
export function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return part.slice(eq + 1).trim();
      }
    }
  }
  return null;
}

let redirecting = false;

/** Overridable in tests. */
export const authHooks = {
  redirectToLogin(): void {
    if (typeof window === "undefined" || redirecting) return;
    if (window.location.pathname.startsWith(LOGIN_PATH)) return;
    redirecting = true;
    window.location.replace(LOGIN_PATH);
  },
};

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** JSON body (serialised) or FormData (sent as multipart). */
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Set for login and refresh: a 401 there is a real answer, not a reason to refresh. */
  skipRefresh?: boolean;
  signal?: AbortSignal;
}

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const url = `${API_BASE}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function send(path: string, opts: RequestOptions): Promise<Response> {
  const method = opts.method ?? "GET";
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) {
    body = opts.body; // the browser sets the multipart boundary
  } else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }
  if (WRITE_METHODS.has(method)) {
    const csrf = readCookie(CSRF_COOKIE);
    if (csrf) headers[CSRF_HEADER] = csrf;
  }
  try {
    return await fetch(buildUrl(path, opts.query), {
      method,
      headers,
      body,
      credentials: "same-origin",
      signal: opts.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new AdminApiError(
      0,
      "NETWORK_ERROR",
      "Could not reach the server. Check your connection and try again.",
    );
  }
}

async function toError(res: Response): Promise<AdminApiError> {
  let code: ApiErrorCode = res.status >= 500 ? "INTERNAL" : "ERROR";
  let message = `Request failed (HTTP ${res.status}).`;
  let details: unknown;
  try {
    const json = (await res.json()) as {
      error?: { code?: string; message?: string; details?: unknown };
    } | null;
    if (json?.error) {
      code = json.error.code ?? code;
      message = json.error.message ?? message;
      details = json.error.details;
    }
  } catch {
    // Non-JSON error body: keep the generic message.
  }
  const retry = Number(res.headers.get("Retry-After"));
  return new AdminApiError(
    res.status,
    code,
    message,
    details,
    Number.isFinite(retry) && retry > 0 ? retry : null,
  );
}

let refreshing: Promise<boolean> | null = null;

/** One refresh at a time; concurrent 401s share it. */
function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const res = await send("/admin/auth/refresh", { method: "POST", skipRefresh: true });
      return res.ok;
    } catch {
      return false;
    } finally {
      // Allow a later refresh after this one settles.
      queueMicrotask(() => {
        refreshing = null;
      });
    }
  })();
  return refreshing;
}

/** Performs a request and returns the raw successful Response (after the refresh-and-retry dance). */
export async function adminRequestRaw(path: string, opts: RequestOptions = {}): Promise<Response> {
  let res = await send(path, opts);
  if (res.status === 401 && !opts.skipRefresh) {
    if (await refreshSession()) {
      res = await send(path, opts);
    }
    if (res.status === 401) {
      authHooks.redirectToLogin();
      throw await toError(res);
    }
  }
  if (!res.ok) throw await toError(res);
  return res;
}

/** Performs a request and returns the parsed JSON body (`null` for 204). */
export async function adminRequest<T = unknown>(
  path: string,
  opts: RequestOptions = {},
): Promise<T> {
  const res = await adminRequestRaw(path, opts);
  if (res.status === 204) return null as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

/** For `{ data }` responses. */
export async function apiData<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const json = await adminRequest<{ data: T }>(path, opts);
  return json.data;
}

/** For `{ data, meta }` list responses. */
export async function apiList<T>(path: string, query?: RequestOptions["query"]): Promise<Paged<T>> {
  const json = await adminRequest<{ data: T[]; meta: Paged<T>["meta"] }>(path, { query });
  return { items: json.data, meta: json.meta };
}

/** Downloads a CSV (or any file) the API returns, through the same auth path. */
export async function downloadFile(
  path: string,
  filename: string,
  query?: RequestOptions["query"],
): Promise<void> {
  const res = await adminRequestRaw(path, { query });
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A friendly message for any thrown value. */
export function errorMessage(err: unknown): string {
  if (err instanceof AdminApiError) {
    if (err.code === "RATE_LIMITED") {
      return err.retryAfterSeconds
        ? `Too many attempts. Try again in ${formatWait(err.retryAfterSeconds)}.`
        : "Too many attempts. Please wait a few minutes and try again.";
    }
    return err.message;
  }
  return err instanceof Error ? err.message : "Something went wrong.";
}

function formatWait(seconds: number): string {
  if (seconds < 90) return `${Math.ceil(seconds)} seconds`;
  return `${Math.ceil(seconds / 60)} minutes`;
}
