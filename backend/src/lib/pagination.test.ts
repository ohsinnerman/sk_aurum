import { describe, expect, it } from "vitest";
import { buildMeta, MAX_PAGE_SIZE, paginationQuerySchema, parsePagination } from "./pagination.js";

describe("parsePagination", () => {
  it("applies defaults", () => {
    expect(parsePagination()).toEqual({ page: 1, pageSize: 20, skip: 0, take: 20 });
  });

  it("parses strings and computes skip", () => {
    expect(parsePagination({ page: "3", pageSize: "10" })).toEqual({
      page: 3,
      pageSize: 10,
      skip: 20,
      take: 10,
    });
  });

  it("clamps out-of-range and garbage input", () => {
    expect(parsePagination({ page: -4, pageSize: 100000 })).toMatchObject({
      page: 1,
      pageSize: MAX_PAGE_SIZE,
    });
    expect(parsePagination({ page: "abc", pageSize: 0 })).toMatchObject({ page: 1, pageSize: 1 });
    expect(parsePagination({ page: 2.9 })).toMatchObject({ page: 2 });
  });

  it("honours custom defaults and caps", () => {
    expect(parsePagination({}, { defaultPageSize: 5, maxPageSize: 8 }).pageSize).toBe(5);
    expect(parsePagination({ pageSize: 50 }, { maxPageSize: 8 }).pageSize).toBe(8);
  });
});

describe("buildMeta and schema", () => {
  it("builds meta", () => {
    expect(buildMeta({ page: 2, pageSize: 10 }, 33)).toEqual({ page: 2, pageSize: 10, total: 33 });
  });

  it("validates query strings and rejects oversize pages", () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(paginationQuerySchema.parse({ page: "2", pageSize: "50" })).toEqual({
      page: 2,
      pageSize: 50,
    });
    expect(paginationQuerySchema.safeParse({ pageSize: "101" }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ page: "0" }).success).toBe(false);
  });
});
