import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { moveItem } from "@/lib/admin/reorder";
import { SortableList } from "./SortableList";
import { Button, ConfirmDialog, Dialog, TextField } from "./ui";

function Harness({ onClose = vi.fn() }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen(true)}>Open</button>
      <Dialog
        open={open}
        title="Edit thing"
        onClose={() => {
          setOpen(false);
          onClose();
        }}
        footer={<Button>Save</Button>}
      >
        <TextField label="Name" />
      </Dialog>
    </div>
  );
}

describe("Dialog", () => {
  it("moves focus in, traps Tab and Shift+Tab, closes on Escape and restores focus", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    const opener = screen.getByRole("button", { name: "Open" });
    await user.click(opener);
    const dialog = screen.getByRole("dialog", { name: "Edit thing" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    const close = screen.getByRole("button", { name: "Close dialog" });
    const name = screen.getByLabelText("Name");
    const save = screen.getByRole("button", { name: "Save" });
    expect(close).toHaveFocus();
    await user.tab();
    expect(name).toHaveFocus();
    await user.tab();
    expect(save).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
    await user.tab({ shift: true });
    expect(save).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });
});

describe("ConfirmDialog", () => {
  it("focuses Cancel first and confirms on click", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Delete it?"
        confirmLabel="Delete"
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});

describe("SortableList keyboard reordering", () => {
  it("moves items with the up and down buttons and announces it", async () => {
    const user = userEvent.setup();
    const onReorder = vi.fn();
    render(
      <SortableList
        label="Things"
        items={[
          { id: "a", name: "Alpha" },
          { id: "b", name: "Beta" },
          { id: "c", name: "Gamma" },
        ]}
        getId={(i) => i.id}
        getLabel={(i) => i.name}
        onReorder={onReorder}
        renderItem={(i) => <span>{i.name}</span>}
      />,
    );
    expect(screen.getByRole("button", { name: "Move Alpha up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move Gamma down" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Move Beta up" }));
    expect(onReorder).toHaveBeenCalledWith(["b", "a", "c"]);
    expect(screen.getByRole("status")).toHaveTextContent("Beta moved to position 1 of 3.");
  });
});

describe("moveItem", () => {
  it("moves and clamps", () => {
    expect(moveItem([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    expect(moveItem([1, 2, 3], 2, -5)).toEqual([3, 1, 2]);
    expect(moveItem([1, 2, 3], 9, 0)).toEqual([1, 2, 3]);
  });
});
