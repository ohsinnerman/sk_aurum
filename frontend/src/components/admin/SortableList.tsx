"use client";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useState, type ReactNode } from "react";
import { moveItem } from "@/lib/admin/reorder";
import { cn } from "@/lib/utils";
import { IconButton } from "./ui";

/**
 * A reorderable list. Mouse and touch-pad users can drag rows (native HTML5 drag and drop); everyone, including
 * keyboard and touch users, can use the up and down buttons. `onReorder` gets the full new id order.
 */
export function SortableList<T>({
  items,
  getId,
  getLabel,
  renderItem,
  onReorder,
  disabled,
  label,
  layout = "list",
}: {
  items: readonly T[];
  getId: (item: T) => string;
  /** Human name used in button labels and announcements. */
  getLabel: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  onReorder: (ids: string[]) => void;
  disabled?: boolean;
  label: string;
  layout?: "list" | "grid";
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");

  const ids = items.map(getId);

  function move(from: number, to: number) {
    if (to < 0 || to >= items.length || from === to) return;
    const item = items[from];
    const next = moveItem(ids, from, to);
    onReorder(next);
    if (item !== undefined)
      setAnnounce(`${getLabel(item)} moved to position ${to + 1} of ${items.length}.`);
  }

  return (
    <>
      <ol
        aria-label={label}
        className={cn(
          layout === "grid" ? "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" : "space-y-2",
        )}
      >
        {items.map((item, index) => {
          const id = getId(item);
          return (
            <li
              key={id}
              draggable={!disabled}
              onDragStart={(e) => {
                setDragId(id);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", id);
              }}
              onDragOver={(e) => {
                if (dragId && dragId !== id) {
                  e.preventDefault();
                  setOverId(id);
                }
              }}
              onDragLeave={() => setOverId((o) => (o === id ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                const from = ids.indexOf(dragId ?? "");
                if (from !== -1) move(from, index);
                setDragId(null);
                setOverId(null);
              }}
              onDragEnd={() => {
                setDragId(null);
                setOverId(null);
              }}
              className={cn(
                "relative flex items-stretch gap-1 rounded-sm border bg-paper-50 transition-colors duration-fast",
                overId === id ? "border-gold-500 bg-gold-300/20" : "border-paper-200",
                dragId === id && "opacity-50",
              )}
            >
              {layout === "list" ? (
                <span
                  aria-hidden="true"
                  className="hidden w-8 shrink-0 cursor-grab items-center justify-center text-ink-500 sm:flex"
                >
                  <GripVertical className="size-4" strokeWidth={1.5} />
                </span>
              ) : null}
              <div className="min-w-0 flex-1">{renderItem(item, index)}</div>
              <div
                className={cn(
                  "flex shrink-0 items-center",
                  layout === "grid" && "absolute top-1 right-1 flex-col rounded-sm bg-paper-50/90",
                )}
              >
                <IconButton
                  label={`Move ${getLabel(item)} up`}
                  disabled={disabled || index === 0}
                  onClick={() => move(index, index - 1)}
                >
                  <ArrowUp aria-hidden="true" className="size-4" strokeWidth={1.5} />
                </IconButton>
                <IconButton
                  label={`Move ${getLabel(item)} down`}
                  disabled={disabled || index === items.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowDown aria-hidden="true" className="size-4" strokeWidth={1.5} />
                </IconButton>
              </div>
            </li>
          );
        })}
      </ol>
      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>
    </>
  );
}
