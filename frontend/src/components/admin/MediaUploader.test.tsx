import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";
import { MediaUploader } from "./MediaParts";

let fetchMock: ReturnType<typeof vi.fn>;

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

const png = (size = 500, name = "kettle.png", type = "image/png") =>
  new File([new Uint8Array(size)], name, { type });

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("MediaUploader", () => {
  it("blocks the upload until alt text is given", async () => {
    const user = userEvent.setup();
    wrap(<MediaUploader />);
    await user.upload(screen.getByLabelText("Photograph file"), png());
    await user.click(screen.getByRole("button", { name: /upload photograph/i }));
    expect(screen.getByText(/alt text is required/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a file of the wrong type", async () => {
    const user = userEvent.setup({ applyAccept: false });
    wrap(<MediaUploader />);
    await user.upload(screen.getByLabelText("Photograph file"), png(500, "a.gif", "image/gif"));
    await user.type(screen.getByLabelText(/alt text/i), "A kettle");
    await user.click(screen.getByRole("button", { name: /upload photograph/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/JPEG, PNG, WebP or AVIF/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a file over 5 MB", async () => {
    const user = userEvent.setup();
    wrap(<MediaUploader />);
    await user.upload(screen.getByLabelText("Photograph file"), png(5 * 1024 * 1024 + 10));
    await user.type(screen.getByLabelText(/alt text/i), "A kettle");
    await user.click(screen.getByRole("button", { name: /upload photograph/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/limit is 5 MB/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uploads multipart with alt and the target category", async () => {
    document.cookie = "ska_csrf=tok; path=/";
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: {
            id: "m1",
            url: "u",
            alt: "A kettle",
            width: 1,
            height: 1,
            blurDataUrl: null,
            mimeType: "image/webp",
            bytes: 1,
            variants: [],
            createdAt: "",
          },
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      ),
    );
    const onUploaded = vi.fn();
    const user = userEvent.setup();
    wrap(<MediaUploader categoryId="cat1" onUploaded={onUploaded} />);
    await user.upload(screen.getByLabelText("Photograph file"), png());
    await user.type(screen.getByLabelText(/alt text/i), "  A kettle  ");
    await user.click(screen.getByRole("button", { name: /upload photograph/i }));
    await waitFor(() => expect(onUploaded).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/v1/admin/media");
    const form = init.body as FormData;
    expect(form.get("alt")).toBe("A kettle");
    expect(form.get("categoryId")).toBe("cat1");
    expect((form.get("file") as File).name).toBe("kettle.png");
    expect((init.headers as Record<string, string>)["x-csrf-token"]).toBe("tok");
    document.cookie = "ska_csrf=; path=/; max-age=0";
  });
});
