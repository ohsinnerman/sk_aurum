import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { LoginForm } from "@/components/admin/LoginForm";
import { useHydrated } from "./useHydrated";

function Probe() {
  return <span>{useHydrated() ? "ready" : "not ready"}</span>;
}

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => {} }) }));

describe("useHydrated", () => {
  it("is false in the server HTML and true once hydrated", () => {
    expect(renderToString(<Probe />)).toContain("not ready");
    render(<Probe />);
    expect(screen.getByText("ready")).toBeInTheDocument();
  });
});

describe("forms before JavaScript runs", () => {
  it("the login form posts (never puts the password in the URL) and its button starts disabled", () => {
    const html = renderToString(<LoginForm />);
    expect(html).toMatch(/<form[^>]*method="post"/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
  });
});
