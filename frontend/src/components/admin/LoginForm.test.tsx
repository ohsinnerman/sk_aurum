import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));

import { LoginForm } from "./LoginForm";

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  replace.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe("LoginForm", () => {
  it("labels both fields, offers no remember-me, and validates before sending", async () => {
    const user = userEvent.setup();
    render(<LoginForm />);
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.queryByText(/remember/i)).toBeNull();
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/email address/i)).toHaveFocus();
  });

  it("signs in and goes to the dashboard", async () => {
    fetchMock.mockResolvedValueOnce(
      json({ data: { user: { id: "1", email: "a@b.co", role: "OWNER" }, csrfToken: "t" } }),
    );
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText(/email address/i), "a@b.co");
    await user.type(screen.getByLabelText(/password/i), "secret-pass");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/admin"));
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/v1/admin/auth/login");
    expect(JSON.parse(String(init.body))).toEqual({ email: "a@b.co", password: "secret-pass" });
  });

  it("shows a wrong-password error as an alert and clears the password", async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error: { code: "UNAUTHENTICATED", message: "Invalid email or password" } }, 401),
    );
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText(/email address/i), "a@b.co");
    await user.type(screen.getByLabelText(/password/i), "bad");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(screen.getByLabelText(/password/i)).toHaveValue("");
    expect(replace).not.toHaveBeenCalled();
  });

  it("shows the lockout message from the API plainly", async () => {
    fetchMock.mockResolvedValueOnce(
      json(
        { error: { code: "UNAUTHENTICATED", message: "Account locked. Try again in 15 minutes." } },
        401,
      ),
    );
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText(/email address/i), "a@b.co");
    await user.type(screen.getByLabelText(/password/i), "bad");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Account locked. Try again in 15 minutes.",
    );
  });

  it("explains rate limiting with the wait time", async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error: { code: "RATE_LIMITED", message: "Too many requests" } }, 429, {
        "Retry-After": "900",
      }),
    );
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText(/email address/i), "a@b.co");
    await user.type(screen.getByLabelText(/password/i), "x");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Try again in 15 minutes");
  });
});
