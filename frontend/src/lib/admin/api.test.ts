import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminApiError, adminRequest, apiData, authHooks, errorMessage, readCookie } from "./api";

function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  document.cookie = "ska_csrf=csrf-token-1; path=/";
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = "ska_csrf=; path=/; max-age=0";
});

function headersOf(call: number): Record<string, string> {
  return (fetchMock.mock.calls[call]?.[1] as RequestInit).headers as Record<string, string>;
}

describe("admin api wrapper", () => {
  it("reads the csrf cookie", () => {
    expect(readCookie("ska_csrf")).toBe("csrf-token-1");
    expect(readCookie("missing")).toBeNull();
  });

  it("calls the API same-origin with credentials and no csrf header on reads", async () => {
    fetchMock.mockResolvedValueOnce(json({ data: { id: "1" } }));
    await apiData("/admin/me");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/v1/admin/me");
    expect(init.credentials).toBe("same-origin");
    expect(headersOf(0)["x-csrf-token"]).toBeUndefined();
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"] as const)(
    "sends x-csrf-token on %s",
    async (method) => {
      fetchMock.mockResolvedValueOnce(json({ data: {} }));
      await adminRequest("/admin/thing", { method, body: { a: 1 } });
      expect(headersOf(0)["x-csrf-token"]).toBe("csrf-token-1");
      expect(headersOf(0)["Content-Type"]).toBe("application/json");
    },
  );

  it("sends FormData without forcing a content type", async () => {
    fetchMock.mockResolvedValueOnce(json({ data: {} }, { status: 201 }));
    const form = new FormData();
    form.append("alt", "x");
    await adminRequest("/admin/media", { method: "POST", body: form });
    expect(headersOf(0)["Content-Type"]).toBeUndefined();
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).body).toBe(form);
  });

  it("builds query strings and skips empty values", async () => {
    fetchMock.mockResolvedValueOnce(json({ data: [] }));
    await adminRequest("/admin/enquiries", {
      query: { page: 2, status: "", q: undefined, x: "a b" },
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/v1/admin/enquiries?page=2&x=a+b");
  });

  it("refreshes once on 401 and retries the original request", async () => {
    const redirect = vi.spyOn(authHooks, "redirectToLogin").mockImplementation(() => {});
    fetchMock
      .mockResolvedValueOnce(
        json({ error: { code: "UNAUTHENTICATED", message: "x" } }, { status: 401 }),
      )
      .mockResolvedValueOnce(json({ data: { csrfToken: "n" } }))
      .mockResolvedValueOnce(json({ data: { id: "1" } }));
    const out = await apiData<{ id: string }>("/admin/me");
    expect(out).toEqual({ id: "1" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/v1/admin/auth/refresh");
    expect((fetchMock.mock.calls[1]?.[1] as RequestInit).method).toBe("POST");
    expect(redirect).not.toHaveBeenCalled();
  });

  it("redirects to login when the retry is also a 401", async () => {
    const redirect = vi.spyOn(authHooks, "redirectToLogin").mockImplementation(() => {});
    const unauth = () =>
      json({ error: { code: "UNAUTHENTICATED", message: "Sign in again" } }, { status: 401 });
    fetchMock
      .mockResolvedValueOnce(unauth())
      .mockResolvedValueOnce(json({ data: { csrfToken: "n" } }))
      .mockResolvedValueOnce(unauth());
    await expect(apiData("/admin/me")).rejects.toMatchObject({ status: 401 });
    expect(redirect).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("redirects to login when the refresh itself fails", async () => {
    const redirect = vi.spyOn(authHooks, "redirectToLogin").mockImplementation(() => {});
    const unauth = () =>
      json({ error: { code: "UNAUTHENTICATED", message: "no" } }, { status: 401 });
    fetchMock
      .mockResolvedValueOnce(unauth())
      .mockResolvedValueOnce(unauth())
      .mockResolvedValueOnce(unauth());
    await expect(apiData("/admin/me")).rejects.toBeInstanceOf(AdminApiError);
    expect(redirect).toHaveBeenCalledOnce();
  });

  it("does not try to refresh when skipRefresh is set (login)", async () => {
    const redirect = vi.spyOn(authHooks, "redirectToLogin").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(
      json(
        { error: { code: "UNAUTHENTICATED", message: "Wrong email or password" } },
        { status: 401 },
      ),
    );
    await expect(
      adminRequest("/admin/auth/login", { method: "POST", body: {}, skipRefresh: true }),
    ).rejects.toMatchObject({ message: "Wrong email or password" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("maps the error envelope to a typed error", async () => {
    fetchMock.mockResolvedValueOnce(
      json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid request",
            details: [{ path: ["social", "x"], message: "Not a URL" }],
          },
        },
        { status: 400 },
      ),
    );
    const err = (await apiData("/admin/settings", { method: "PUT", body: {} }).catch(
      (e) => e,
    )) as AdminApiError;
    expect(err).toBeInstanceOf(AdminApiError);
    expect(err).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid request",
    });
    expect(err.fieldErrors).toEqual({ "social.x": "Not a URL" });
  });

  it("captures Retry-After for rate limits and words the message", async () => {
    fetchMock.mockResolvedValueOnce(
      json(
        { error: { code: "RATE_LIMITED", message: "Too many requests" } },
        { status: 429, headers: { "Retry-After": "600" } },
      ),
    );
    const err = (await adminRequest("/x", { skipRefresh: true }).catch((e) => e)) as AdminApiError;
    expect(err.code).toBe("RATE_LIMITED");
    expect(err.retryAfterSeconds).toBe(600);
    expect(errorMessage(err)).toBe("Too many attempts. Try again in 10 minutes.");
  });

  it("handles non-JSON error bodies and network failures", async () => {
    fetchMock.mockResolvedValueOnce(new Response("<html>bad gateway</html>", { status: 502 }));
    await expect(adminRequest("/x")).rejects.toMatchObject({ status: 502, code: "INTERNAL" });
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(adminRequest("/x")).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });

  it("returns null for 204", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(adminRequest("/admin/auth/logout", { method: "POST" })).resolves.toBeNull();
  });
});
