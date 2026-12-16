import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { mockMatchMedia } from "@/test/match-media";
import { ToastProvider, useToast } from "./Toast";

beforeEach(() => mockMatchMedia({ "prefers-reduced-motion": true }));

function Trigger({ duration }: { duration?: number }) {
  const { toast } = useToast();
  return (
    <button
      onClick={() =>
        toast({
          title: "Message sent",
          description: "We will reply soon.",
          ...(duration !== undefined ? { duration } : {}),
        })
      }
    >
      go
    </button>
  );
}

describe("Toast", () => {
  it("has a polite live region that announces new toasts", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    const region = screen.getByRole("status", { name: "Notifications" });
    expect(region).toHaveAttribute("aria-live", "polite");
    await user.click(screen.getByRole("button", { name: "go" }));
    expect(await screen.findByText("Message sent")).toBeInTheDocument();
    expect(region).toContainElement(screen.getByText("Message sent"));
  });

  it("dismisses with the close button", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Trigger duration={0} />
      </ToastProvider>,
    );
    await user.click(screen.getByRole("button", { name: "go" }));
    await user.click(await screen.findByRole("button", { name: "Dismiss notification" }));
    await waitFor(() => expect(screen.queryByText("Message sent")).not.toBeInTheDocument());
  });

  it("auto-dismisses after its duration", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Trigger duration={80} />
      </ToastProvider>,
    );
    await user.click(screen.getByRole("button", { name: "go" }));
    await screen.findByText("Message sent");
    await waitFor(() => expect(screen.queryByText("Message sent")).not.toBeInTheDocument(), {
      timeout: 2000,
    });
  });

  it("throws when used outside the provider", () => {
    const Bad = () => {
      useToast();
      return null;
    };
    expect(() => render(<Bad />)).toThrow(/ToastProvider/);
    void act;
  });
});
