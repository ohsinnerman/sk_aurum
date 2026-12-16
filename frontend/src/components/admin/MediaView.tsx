"use client";

import { useState } from "react";
import { useOptimisticList } from "@/lib/admin/useOptimisticList";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/admin/api";
import { useCategories, useItems, useMediaList, useReorderGallery } from "@/lib/admin/hooks";
import type { AdminMedia } from "@/lib/admin/types";
import { MediaCard, MediaUploader } from "./MediaParts";
import { SortableList } from "./SortableList";
import { Card, EmptyState, PageHeader, Pagination, QueryState, SelectField } from "./ui";

const PAGE_SIZE = 24;

export function MediaView() {
  const cats = useCategories();
  const [filterCat, setFilterCat] = useState("");
  const [page, setPage] = useState(1);
  const media = useMediaList(page, filterCat ? { categoryId: filterCat } : {});
  const reorder = useReorderGallery("categories");
  const { toast } = useToast();

  // Upload target.
  const [targetCat, setTargetCat] = useState("");
  const [targetItem, setTargetItem] = useState("");
  const targetItems = useItems(targetCat || null);

  const [rows, setOrder] = useOptimisticList(media.data?.items);
  const total = media.data?.meta.total ?? 0;
  const canReorder = filterCat !== "" && total <= PAGE_SIZE;

  async function onReorder(ids: string[]) {
    const byId = new Map(rows.map((m) => [m.id, m]));
    setOrder(ids.map((id) => byId.get(id)).filter((m): m is AdminMedia => !!m));
    try {
      await reorder.mutateAsync({ id: filterCat, ids });
    } catch (err) {
      setOrder(null);
      toast({ title: "Could not reorder", description: errorMessage(err) });
    }
  }

  return (
    <>
      <PageHeader
        title="Media"
        description="Upload and manage product photographs. Every photograph needs alt text."
      />

      <Card aria-labelledby="media-upload" className="mb-10">
        <h2 id="media-upload" className="font-display text-2xl text-ink-900">
          Upload a photograph
        </h2>
        <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_20rem]">
          <MediaUploader
            categoryId={targetCat && !targetItem ? targetCat : undefined}
            itemId={targetItem || undefined}
          />
          <div className="space-y-4">
            <SelectField
              label="Attach to category (optional)"
              value={targetCat}
              onChange={(e) => {
                setTargetCat(e.target.value);
                setTargetItem("");
              }}
            >
              <option value="">Not attached</option>
              {(cats.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Attach to item (optional)"
              value={targetItem}
              disabled={!targetCat}
              onChange={(e) => setTargetItem(e.target.value)}
              hint="Choose a category first. With no item, the photograph joins the category gallery."
            >
              <option value="">No item</option>
              {(targetItems.data ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </SelectField>
          </div>
        </div>
      </Card>

      <section aria-labelledby="media-library">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <h2 id="media-library" className="font-display text-2xl text-ink-900">
            Library
          </h2>
          <SelectField
            label="Show photographs from"
            className="w-full max-w-xs"
            value={filterCat}
            onChange={(e) => {
              setFilterCat(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All photographs</option>
            {(cats.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
        </div>
        <QueryState isLoading={media.isPending} error={media.error} onRetry={() => media.refetch()}>
          {rows.length === 0 ? (
            <EmptyState>No photographs yet.</EmptyState>
          ) : canReorder ? (
            <>
              <p className="mb-3 text-sm text-ink-500">
                Drag to reorder this category&apos;s gallery, or use the arrows. The first
                photograph is the cover.
              </p>
              <SortableList
                label="Category gallery"
                layout="grid"
                items={rows}
                getId={(m) => m.id}
                getLabel={(m) => m.alt}
                disabled={reorder.isPending}
                onReorder={onReorder}
                renderItem={(m) => <MediaCard media={m} compact />}
              />
            </>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {rows.map((m) => (
                <li key={m.id} className="overflow-hidden rounded-sm border border-paper-200">
                  <MediaCard media={m} compact />
                </li>
              ))}
            </ul>
          )}
          {media.data ? (
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
          ) : null}
        </QueryState>
      </section>
    </>
  );
}
