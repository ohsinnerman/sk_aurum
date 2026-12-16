import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";
import { mockMatchMedia } from "@/test/match-media";
import { CareersInterestForm } from "./CareersInterestForm";

const submitCareerInterest = vi.fn();
vi.mock("@/lib/api-client", () => ({
  submitCareerInterest: (...args: unknown[]) => submitCareerInterest(...args),
}));

beforeEach(() => {
  mockMatchMedia({ "prefers-reduced-motion": true });
  submitCareerInterest.mockReset();
});

const renderForm = (opening?: { id: string; title: string }) =>
  render(
    <ToastProvider>
      <CareersInterestForm opening={opening ?? null} />
    </ToastProvider>,
  );

describe("CareersInterestForm", () => {
  it("validates required fields and an https resume link", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByLabelText(/^Resume link/), "http://example.com/cv");
    await user.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() =>
      expect(document.getElementById("careers-resume-msg") ?? document.body).toHaveTextContent(
        /https/i,
      ),
    );
    expect(submitCareerInterest).not.toHaveBeenCalled();
  });

  it("has a hidden honeypot", () => {
    renderForm();
    const trap = document.querySelector<HTMLInputElement>('input[name="website"]');
    expect(trap).toHaveAttribute("tabindex", "-1");
    expect(trap).toHaveAttribute("autocomplete", "off");
  });

  it("sends the preselected opening with an empty honeypot and numeric startedAt", async () => {
    submitCareerInterest.mockResolvedValue({ status: "ok", id: "c1" });
    const user = userEvent.setup();
    renderForm({ id: "op-1", title: "Sales associate" });
    expect(screen.getByLabelText(/^Role/)).toHaveValue("Sales associate");
    await user.type(screen.getByLabelText(/^Name/), "Ravi K");
    await user.type(
      screen.getByLabelText(/^Email( |$)/, { selector: "input[type=email]" }),
      "ravi@example.com",
    );
    await user.type(screen.getByLabelText(/^Message/), "I would love to help build the brand.");
    await user.click(screen.getByRole("button", { name: /send/i }));
    await screen.findByText(/we have your details/i);
    const body = submitCareerInterest.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(body).toMatchObject({ openingId: "op-1", website: "", roleInterest: "Sales associate" });
    expect(typeof body.startedAt).toBe("number");
  });
});
