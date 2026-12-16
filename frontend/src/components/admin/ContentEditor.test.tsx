import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";
import { metaFor } from "@/lib/admin/content-meta";
import { fromDraft, toDraft, validateDraft } from "@/lib/admin/content-meta";
import type { ContentBlock } from "@/lib/admin/types";
import { ContentEditor } from "./ContentEditor";

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>,
  );
}

const block = (key: string, kind: ContentBlock["kind"], value: unknown): ContentBlock => ({
  key,
  kind,
  value,
  updatedBy: null,
  updatedAt: "2026-12-16T00:00:00.000Z",
});

function editor(key: string, kind: ContentBlock["kind"], value: unknown, onDirty = vi.fn()) {
  const meta = metaFor(key)!;
  return wrap(
    <ContentEditor block={block(key, kind, value)} meta={meta} onDirtyChange={onDirty} />,
  );
}

describe("ContentEditor value types", () => {
  it("text: a single-line field with a character count", () => {
    editor("home.hero.tagline", "text", "Premium Quality. Affordable Prices.");
    const input = screen.getByRole("textbox", { name: "Hero tagline" });
    expect(input.tagName).toBe("INPUT");
    expect(screen.getByText(/35 of 200 characters/)).toBeInTheDocument();
  });

  it("markdown: a textarea with a live preview that renders headings and bold", async () => {
    const user = userEvent.setup();
    editor("about.body", "markdown", "Hello");
    const area = screen.getByRole("textbox", { name: "Markdown" });
    expect(area.tagName).toBe("TEXTAREA");
    await user.clear(area);
    await user.type(area, "## Our story{enter}{enter}We make **good** things.");
    const preview = screen.getByRole("region", { name: "Preview" });
    expect(within(preview).getByRole("heading", { name: "Our story" })).toBeInTheDocument();
    expect(within(preview).getByText("good").tagName).toBe("STRONG");
  });

  it("list: add, remove and reorder entries", async () => {
    const user = userEvent.setup();
    editor("home.marquee", "list", ["Alpha", "Beta"]);
    expect(screen.getByLabelText("Entry 1")).toHaveValue("Alpha");
    await user.click(screen.getByRole("button", { name: "Add entry" }));
    expect(screen.getByLabelText("Entry 3")).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Move entry 2 up" }));
    expect(screen.getByLabelText("Entry 1")).toHaveValue("Beta");
    await user.click(screen.getByRole("button", { name: "Remove entry 3" }));
    expect(screen.queryByLabelText("Entry 3")).toBeNull();
  });

  it("steps: repeatable title and description pairs", async () => {
    const user = userEvent.setup();
    editor("futurePlans.steps", "steps", [{ title: "Now", body: "Showcase" }]);
    expect(screen.getByLabelText("Step 1 title")).toHaveValue("Now");
    await user.click(screen.getByRole("button", { name: "Add step" }));
    expect(screen.getByLabelText("Step 2 title")).toBeInTheDocument();
    expect(screen.getByLabelText("Step 2 description")).toBeInTheDocument();
  });

  it("date: a YYYY-MM-DD field", () => {
    editor("privacy.updatedAt", "date", "2026-12-16");
    expect(screen.getByRole("textbox", { name: "Privacy policy last updated" })).toHaveValue(
      "2026-12-16",
    );
  });

  it("privacy keys show the legal review warning; other keys do not", () => {
    const { unmount } = editor("privacy.body", "markdown", "Draft");
    expect(screen.getByText(/To be reviewed by a qualified lawyer/)).toBeInTheDocument();
    unmount();
    editor("vision", "markdown", "Vision");
    expect(screen.queryByText(/qualified lawyer/)).toBeNull();
  });
});

describe("ContentEditor validation and saving", () => {
  it("reports dirty state and keeps Save disabled until something changes", async () => {
    const user = userEvent.setup();
    const onDirty = vi.fn();
    editor("home.hero.tagline", "text", "Original", onDirty);
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: "Hero tagline" }), "!");
    expect(save).toBeEnabled();
    expect(onDirty).toHaveBeenLastCalledWith(true);
    expect(screen.getByText("You have unsaved changes.")).toBeInTheDocument();
  });

  it("blocks saving an empty text and shows the message", async () => {
    const user = userEvent.setup();
    editor("home.hero.tagline", "text", "Original");
    await user.clear(screen.getByRole("textbox", { name: "Hero tagline" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent("This cannot be empty.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("blocks saving a list with an empty entry", async () => {
    const user = userEvent.setup();
    editor("home.marquee", "list", ["Alpha"]);
    await user.click(screen.getByRole("button", { name: "Add entry" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Entry 2 is empty.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("PUTs the trimmed value for the key and shows a toast", async () => {
    document.cookie = "ska_csrf=tok; path=/";
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ data: block("home.hero.tagline", "text", "New tagline") }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    const user = userEvent.setup();
    editor("home.hero.tagline", "text", "Original");
    const input = screen.getByRole("textbox", { name: "Hero tagline" });
    await user.clear(input);
    await user.type(input, "  New tagline  ");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/v1/admin/content/home.hero.tagline");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ value: "New tagline" });
    expect(await screen.findByText(/saved\. press publish/i)).toBeInTheDocument();
    document.cookie = "ska_csrf=; path=/; max-age=0";
  });

  it("shows an API rejection under the form", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ error: { code: "VALIDATION_ERROR", message: "Value is too long" } }),
        {
          status: 400,
          headers: { "content-type": "application/json" },
        },
      ),
    );
    const user = userEvent.setup();
    editor("home.hero.tagline", "text", "Original");
    await user.type(screen.getByRole("textbox", { name: "Hero tagline" }), "x");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Value is too long")).toBeInTheDocument();
  });
});

describe("content-meta helpers", () => {
  it("validates steps and dates", () => {
    const steps = metaFor("futurePlans.steps")!;
    expect(validateDraft(steps, [{ title: "", body: "x" }])).toContain("Step 1 needs a title.");
    expect(validateDraft(steps, [])).toContain("Add at least one step.");
    const date = metaFor("privacy.updatedAt")!;
    expect(validateDraft(date, "2026-13-45")).not.toEqual([]);
    expect(validateDraft(date, "2026-12-16")).toEqual([]);
  });
  it("round-trips drafts", () => {
    expect(fromDraft("list", toDraft("list", [" a ", "b"]))).toEqual(["a", "b"]);
    expect(toDraft("steps", null)).toEqual([]);
  });
});
