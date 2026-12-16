import fallbackJson from "@/content/fallback.json";
import type {
  ApiErrorBody,
  CareerOpening,
  CategoryDetail,
  CategorySummary,
  ContentData,
  FallbackContent,
} from "./types";
import type { CareerInterestInput, EnquiryInput } from "./schemas";

/**
 * Typed API client for docs/API_CONTRACT.md.
 *
 * - `get*` fetchers are for server components (ISR, 60s). They never throw: on a missing
 *   NEXT_PUBLIC_API_URL, a timeout, a non-2xx or a malformed body they return bundled fallback content,
 *   so the informational site always builds and renders.
 * - `submitEnquiry` / `submitCareerInterest` are for the browser and return a discriminated result.
 */

export const fallback = fallbackJson as unknown as FallbackContent;

const REVALIDATE_SECONDS = 60;
const TIMEOUT_MS = 4000;

export const CACHE_TAGS = {
  content: "content",
  categories: "categories",
  category: (slug: string) => `category:${slug}`,
  openings: "openings",
} as const;

function apiBase(): string | null {
  const raw = process.env.NEXT_PUBLIC_API_URL;
  if (!raw) return null;
  return `${raw.replace(/\/$/, "")}/api/v1`;
}

class NotFoundError extends Error {}

async function fetchData<T>(path: string, tags: string[]): Promise<T> {
  const base = apiBase();
  if (!base) throw new Error("NEXT_PUBLIC_API_URL is not set");
  const res = await fetch(`${base}${path}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    next: { revalidate: REVALIDATE_SECONDS, tags },
  });
  if (res.status === 404) throw new NotFoundError(path);
  if (!res.ok) throw new Error(`API ${res.status} for ${path}`);
  const body = (await res.json()) as { data?: T };
  if (body === null || typeof body !== "object" || body.data === undefined) {
    throw new Error("Malformed API response");
  }
  return body.data;
}

export async function getContent(): Promise<ContentData> {
  try {
    const data = await fetchData<ContentData>("/content", [CACHE_TAGS.content]);
    return {
      ...fallback.content,
      ...data,
      // Missing keys fall back to bundled copy so a partial CMS never blanks a section.
      blocks: { ...fallback.content.blocks, ...data.blocks },
      settings: { ...fallback.content.settings, ...data.settings },
    };
  } catch {
    return fallback.content;
  }
}

export async function getCategories(): Promise<CategorySummary[]> {
  try {
    const data = await fetchData<CategorySummary[]>("/categories", [CACHE_TAGS.categories]);
    if (!Array.isArray(data)) throw new Error("Malformed categories");
    return data;
  } catch {
    return fallback.categories.map(toSummary);
  }
}

/** Returns `null` when the API says the category does not exist (or the slug is unknown offline). */
export async function getCategory(slug: string): Promise<CategoryDetail | null> {
  try {
    return await fetchData<CategoryDetail>(`/categories/${encodeURIComponent(slug)}`, [
      CACHE_TAGS.categories,
      CACHE_TAGS.category(slug),
    ]);
  } catch (err) {
    if (err instanceof NotFoundError) return null;
    return fallback.categories.find((c) => c.slug === slug) ?? null;
  }
}

export async function getOpenings(): Promise<CareerOpening[]> {
  try {
    const data = await fetchData<CareerOpening[]>("/careers/openings", [CACHE_TAGS.openings]);
    if (!Array.isArray(data)) throw new Error("Malformed openings");
    return data;
  } catch {
    return fallback.openings;
  }
}

function toSummary(c: CategoryDetail): CategorySummary {
  // Drop the detail-only fields.
  const { items, media, ...summary } = c;
  void items;
  void media;
  return summary;
}

/* ------------------------------------------------------------------ */
/* Submissions (browser)                                               */
/* ------------------------------------------------------------------ */

export type SubmitResult =
  | { status: "ok"; id: string }
  | { status: "validation"; message: string; fieldErrors: Record<string, string> }
  | { status: "rate_limited"; message: string; retryAfterSeconds: number | null }
  | { status: "network_error"; message: string };

function flattenDetails(details: unknown): Record<string, string> {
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
    for (const [k, v] of Object.entries(nested)) {
      add(k, Array.isArray(v) ? v[0] : v);
    }
  }
  return out;
}

async function post(path: string, body: unknown): Promise<SubmitResult> {
  const base = apiBase();
  if (!base) {
    return {
      status: "network_error",
      message:
        "The enquiry service is not available right now. Please call or WhatsApp us instead.",
    };
  }
  try {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => null)) as
      { data?: { id?: string } } | ApiErrorBody | null;
    if (res.ok) {
      const id = json && "data" in json ? (json.data?.id ?? "") : "";
      return { status: "ok", id };
    }
    const err = json && "error" in json ? json.error : undefined;
    if (res.status === 429 || err?.code === "RATE_LIMITED") {
      const retry = Number(res.headers.get("Retry-After"));
      return {
        status: "rate_limited",
        message: "Too many attempts. Please wait a moment and try again.",
        retryAfterSeconds: Number.isFinite(retry) && retry > 0 ? retry : null,
      };
    }
    if (res.status === 400 || err?.code === "VALIDATION_ERROR") {
      return {
        status: "validation",
        message: err?.message ?? "Please check the highlighted fields.",
        fieldErrors: flattenDetails(err?.details),
      };
    }
    return {
      status: "network_error",
      message: "Something went wrong on our side. Please try again or contact us directly.",
    };
  } catch {
    return {
      status: "network_error",
      message: "We could not reach the server. Check your connection and try again.",
    };
  }
}

export const submitEnquiry = (input: EnquiryInput): Promise<SubmitResult> =>
  post("/enquiries", input);

export const submitCareerInterest = (input: CareerInterestInput): Promise<SubmitResult> =>
  post("/careers/interest", input);
