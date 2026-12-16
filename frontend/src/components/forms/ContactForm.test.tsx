import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui/Toast";
import { mockMatchMedia } from "@/test/match-media";
import { ContactForm } from "./ContactForm";

const submitEnquiry = vi.fn();
let search = "";

vi.mock("@/lib/api-client", () => ({
  submitEnquiry: (...args: unknown[]) => submitEnquiry(...args),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search),
}));

const categories = [
  { slug: "electronics", name: "Electronics" },
  { slug: "home-appliances", name: "Home Appliances" },
];

function setup() {
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <ContactForm categories={categories} />
    </ToastProvider>,
  );
  return user;
}

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^Name/), "Asha Rao");
  await user.type(
    screen.getByLabelText(/^Email( |$)/, { selector: "input[type=email]" }),
    "asha@example.com",
  );
  await user.type(screen.getByLabelText(/^Message/), "I would like a catalogue please.");
}

beforeEach(() => {
  mockMatchMedia({ "prefers-reduced-motion": true });
  submitEnquiry.mockReset();
  search = "";
});

describe("ContactForm", () => {
  it("shows inline errors tied to fields and an announced summary", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: /send enquiry/i }));
    const name = await screen.findByLabelText(/^Name/);
    await waitFor(() => expect(name).toHaveAttribute("aria-invalid", "true"));
    expect(name).toHaveAttribute("aria-describedby", "enquiry-name-msg");
    expect(document.getElementById("enquiry-name-msg")).toHaveTextContent(/at least 2/i);
    const live = document.getElementById("enquiry-status");
    expect(live).toHaveAttribute("aria-live", "polite");
    expect(live).toHaveTextContent(/please fix these fields/i);
    expect(submitEnquiry).not.toHaveBeenCalled();
  });

  it("keeps the honeypot out of reach of people and assistive tech", () => {
    setup();
    const trap = document.querySelector<HTMLInputElement>('input[name="website"]');
    expect(trap).not.toBeNull();
    expect(trap).toHaveAttribute("tabindex", "-1");
    expect(trap).toHaveAttribute("autocomplete", "off");
    expect(trap?.closest("[aria-hidden='true']")).not.toBeNull();
  });

  it("submits a valid enquiry with an empty honeypot and a numeric startedAt, then shows success", async () => {
    submitEnquiry.mockResolvedValue({ status: "ok", id: "e1" });
    const user = setup();
    await fillValid(user);
    await user.click(screen.getByRole("button", { name: /send enquiry/i }));
    await screen.findByText(/your enquiry is on its way/i);
    const body = submitEnquiry.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(body.website).toBe("");
    expect(typeof body.startedAt).toBe("number");
    expect(body.name).toBe("Asha Rao");
    expect(body).not.toHaveProperty("phone");
    await user.click(screen.getByRole("button", { name: /send another enquiry/i }));
    expect(await screen.findByLabelText(/^Name/)).toHaveValue("");
  });

  it("explains a rate-limited response and keeps the form", async () => {
    submitEnquiry.mockResolvedValue({
      status: "rate_limited",
      message: "Too many attempts. Please wait a moment and try again.",
      retryAfterSeconds: 30,
    });
    const user = setup();
    await fillValid(user);
    await user.click(screen.getByRole("button", { name: /send enquiry/i }));
    const status = document.getElementById("enquiry-status");
    await waitFor(() => expect(status).toHaveTextContent(/too many attempts.*30 seconds/i));
    expect(screen.getByLabelText(/^Name/)).toHaveValue("Asha Rao");
  });

  it("maps server field errors onto the fields", async () => {
    submitEnquiry.mockResolvedValue({
      status: "validation",
      message: "Invalid",
      fieldErrors: { email: "That email is not accepted." },
    });
    const user = setup();
    await fillValid(user);
    await user.click(screen.getByRole("button", { name: /send enquiry/i }));
    await waitFor(() =>
      expect(document.getElementById("enquiry-email-msg")).toHaveTextContent(/not accepted/i),
    );
  });

  it("preselects the category from ?category=", () => {
    search = "category=electronics";
    setup();
    expect(screen.getByLabelText(/^Category/)).toHaveValue("electronics");
  });

  it("ignores an unknown ?category=", () => {
    search = "category=nonsense";
    setup();
    expect(screen.getByLabelText(/^Category/)).toHaveValue("");
  });
});
