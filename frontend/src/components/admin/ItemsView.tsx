"use client";

import { Pencil, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useOptimisticList } from "@/lib/admin/useOptimisticList";
import { useToast } from "@/components/ui/Toast";
import { AdminApiError, errorMessage } from "@/lib/admin/api";
import {
  useCategories,
  useCreateItem,
  useDeleteItem,
  useItems,
  useReorderItems,
  useSetItemPublished,
  useUpdateItem,
} from "@/lib/admin/hooks";
import type { AdminItem } from "@/lib/admin/types";
import { GalleryManager } from "./GalleryManager";
import { SortableList } from "./SortableList";
import {
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Notice,
  PageHeader,
  QueryState,
  SelectField,
  Switch,
  TextAreaField,
  TextField,
} from "./ui";

/** No price or stock fields: the site is informational (see brief 8.9 for the future shop). */
function ItemForm({
  item,
  categoryId,
  onDone,
}: {
  item: AdminItem | null;
  categoryId: string;
  onDone: () => void;
}) {
  const create = useCreateItem();
  const update = useUpdateItem();
  const { toast } = useToast();
  const [name, setName] = useState(item?.name ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [isPublished, setPublished] = useState(item?.isPublished ?? false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = "Enter a name of at least 2 characters.";
    if (description.trim() === "") next.description = "Enter a short description.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;
    try {
      if (item) {
        await update.mutateAsync({
          id: item.id,
          body: { name: name.trim(), description: description.trim(), isPublished },
        });
      } else {
        await create.mutateAsync({
          categoryId,
          name: name.trim(),
          description: description.trim(),
          isPublished,
        });
      }
      toast({ title: item ? "Item saved" : "Item created" });
      onDone();
    } catch (err) {
      if (err instanceof AdminApiError && Object.keys(err.fieldErrors).length)
        setErrors(err.fieldErrors);
      setFormError(errorMessage(err));
    }
  }

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-4">
      {formError ? <Notice tone="error">{formError}</Notice> : null}
      <TextField
        label="Name"
        required
        value={name}
        maxLength={120}
        error={errors.name}
        data-autofocus
        onChange={(e) => setName(e.target.value)}
      />
      <TextAreaField
        label="Description"
        required
        value={description}
        maxLength={1000}
        error={errors.description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <Switch
        label="Published"
        checked={isPublished}
        onChange={setPublished}
        hint="Unpublished items are hidden from the website."
      />
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="primary" loading={create.isPending || update.isPending}>
          {item ? "Save item" : "Create item"}
        </Button>
      </div>
    </form>
  );
}

export function ItemsView() {
  const cats = useCategories();
  const [chosenCategory, setCategoryId] = useState<string | null>(null);
  const categoryId = chosenCategory ?? cats.data?.[0]?.id ?? null;
  const items = useItems(categoryId);
  const setPublished = useSetItemPublished();
  const reorder = useReorderItems();
  const remove = useDeleteItem();
  const { toast } = useToast();
  const [editing, setEditing] = useState<AdminItem | "new" | null>(null);
  const [gallery, setGallery] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminItem | null>(null);

  const [list, setOrder] = useOptimisticList(items.data);

  async function onReorder(ids: string[]) {
    if (!categoryId) return;
    const byId = new Map(list.map((i) => [i.id, i]));
    setOrder(ids.map((id) => byId.get(id)).filter((i): i is AdminItem => !!i));
    try {
      await reorder.mutateAsync({ categoryId, ids });
    } catch (err) {
      setOrder(null);
      toast({ title: "Could not reorder", description: errorMessage(err) });
    }
  }

  async function toggle(item: AdminItem, published: boolean) {
    try {
      await setPublished.mutateAsync({ id: item.id, published });
      toast({ title: published ? `${item.name} published` : `${item.name} unpublished` });
    } catch (err) {
      toast({ title: "Could not update", description: errorMessage(err) });
    }
  }

  async function onDelete() {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.id);
      toast({ title: "Item deleted" });
    } catch (err) {
      toast({ title: "Could not delete the item", description: errorMessage(err) });
    }
    setDeleting(null);
  }

  const galleryItem = list.find((i) => i.id === gallery) ?? null;

  return (
    <>
      <PageHeader
        title="Items"
        description="The products shown inside each category."
        actions={
          <Button variant="primary" disabled={!categoryId} onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            New item
          </Button>
        }
      />
      <QueryState isLoading={cats.isPending} error={cats.error} onRetry={() => cats.refetch()}>
        <SelectField
          label="Category"
          className="mb-6 max-w-sm"
          value={categoryId ?? ""}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          {(cats.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>

        <QueryState
          isLoading={categoryId !== null && items.isPending}
          error={items.error}
          onRetry={() => items.refetch()}
        >
          {categoryId === null ? (
            <EmptyState>Create a category first, then add its items here.</EmptyState>
          ) : list.length === 0 ? (
            <EmptyState>No items in this category yet.</EmptyState>
          ) : (
            <SortableList
              label="Items"
              items={list}
              getId={(i) => i.id}
              getLabel={(i) => i.name}
              disabled={reorder.isPending}
              onReorder={onReorder}
              renderItem={(i) => (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-2 py-2 sm:px-3">
                  <div className="min-w-40 flex-1">
                    <p className="font-semibold text-ink-900">{i.name}</p>
                    <p className="line-clamp-1 text-sm text-ink-500">{i.description}</p>
                  </div>
                  <Badge tone={i.isPublished ? "gold" : "neutral"}>
                    {i.isPublished ? "Published" : "Draft"}
                  </Badge>
                  <Switch
                    label={`Publish ${i.name}`}
                    checked={i.isPublished}
                    onChange={(v) => toggle(i, v)}
                    disabled={setPublished.isPending}
                  />
                  <div className="flex gap-2">
                    <Button onClick={() => setEditing(i)} aria-label={`Edit ${i.name}`}>
                      <Pencil aria-hidden="true" className="size-4" />
                      Edit
                    </Button>
                    <Button onClick={() => setGallery(i.id)} aria-label={`Gallery for ${i.name}`}>
                      Gallery ({i.media.length})
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => setDeleting(i)}
                      aria-label={`Delete ${i.name}`}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              )}
            />
          )}
        </QueryState>
      </QueryState>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "New item" : "Edit item"}
        side
      >
        {editing !== null && categoryId ? (
          <ItemForm
            key={editing === "new" ? "new" : editing.id}
            item={editing === "new" ? null : editing}
            categoryId={categoryId}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Dialog>

      <Dialog
        open={galleryItem !== null}
        onClose={() => setGallery(null)}
        title={galleryItem ? `${galleryItem.name}: gallery` : "Gallery"}
        side
      >
        {galleryItem ? (
          <GalleryManager kind="items" ownerId={galleryItem.id} media={galleryItem.media} />
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.name ?? "item"}?`}
        description="The item and its photographs are removed. This cannot be undone."
        confirmLabel="Delete item"
        busy={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={onDelete}
      />
    </>
  );
}
