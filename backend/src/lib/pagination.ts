import { z } from "zod";

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** Reusable zod fragment for `?page=&pageSize=` query strings. */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export interface PageParams {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
}

/** Lenient parser for already-trusted values: clamps instead of rejecting. */
export function parsePagination(
  input: { page?: unknown; pageSize?: unknown } = {},
  opts: { defaultPageSize?: number; maxPageSize?: number } = {},
): PageParams {
  const max = opts.maxPageSize ?? MAX_PAGE_SIZE;
  const def = opts.defaultPageSize ?? DEFAULT_PAGE_SIZE;
  const toInt = (v: unknown): number | undefined => {
    const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
    return Number.isFinite(n) ? Math.trunc(n) : undefined;
  };
  const page = Math.max(1, toInt(input.page) ?? 1);
  const pageSize = Math.min(max, Math.max(1, toInt(input.pageSize) ?? def));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

export function buildMeta(params: Pick<PageParams, "page" | "pageSize">, total: number): PageMeta {
  return { page: params.page, pageSize: params.pageSize, total };
}
