"use client";

import { Pencil, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useOptimisticList } from "@/lib/admin/useOptimisticList";
import { useToast } from "@/components/ui/Toast";
import { AdminApiError, errorMessage } from "@/lib/admin/api";
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useReorderCategories,
  useUpdateCategory,
} from "@/lib/admin/hooks";
import type { AdminCategory, CategoryInput } from "@/lib/admin/types";
import { categoryIcons } from "@/lib/category-icons";
import type { IconKey } from "@/lib/types";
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

export const ICON_OPTIONS: { key: IconKey; label: string }[] = [
  { key: "home-appliances", label: "Home appliances" },
  { key: "beauty-personal-care", label: "Beauty and personal care" },
  { key: "electronics", label: "Electronics" },
  { key: "groceries-daily-essentials", label: "Groceries and daily essentials" },
  { key: "kitchen-household", label: "Kitchen and household" },
  { key: "fashion-lifestyle", label: "Fashion and lifestyle" },
];

const EMPTY: CategoryInput = {
  name: "",
  description: "",
  iconKey: "home-appliances",
  seoTitle: null,
  seoDescription: null,
  isPublished: false,
};

function CategoryForm({
  category,
  onDone,
}: {
  category: AdminCategory | null;
  onDone: () => void;
}) {
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const { toast } = useToast();
  const [form, setForm] = useState<CategoryInput>(
    category
      ? {
          name: category.name,
          description: category.description,
          iconKey: category.iconKey,
          seoTitle: category.seoTitle,
          seoDescription: category.seoDescription,
          isPublished: category.isPublished,
        }
      : EMPTY,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const busy = create.isPending || update.isPending;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = "Enter a name of at least 2 characters.";
    if (form.description.trim() === "") next.description = "Enter a short description.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;
    const body: CategoryInput = {
      ...form,
      name: form.name.trim(),
      description: form.description.trim(),
      seoTitle: form.seoTitle?.trim() || null,
      seoDescription: form.seoDescription?.trim() || null,
    };
    try {
      if (category) await update.mutateAsync({ id: category.id, body });
      else await create.mutateAsync(body);
      toast({ title: category ? "Category saved" : "Category created" });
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
        value={form.name}
        maxLength={80}
        error={errors.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        data-autofocus
      />
      <TextAreaField
        label="Description"
        required
        value={form.description}
        maxLength={500}
        error={errors.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
      />
      <SelectField
        label="Icon"
        value={form.iconKey}
        onChange={(e) => setForm({ ...form, iconKey: e.target.value as IconKey })}
      >
        {ICON_OPTIONS.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label}
          </option>
        ))}
      </SelectField>
      <TextField
        label="SEO title"
        value={form.seoTitle ?? ""}
        maxLength={70}
        error={errors.seoTitle}
        hint="Optional. Shown in search results. Up to 70 characters."
        onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
      />
      <TextAreaField
        label="SEO description"
        value={form.seoDescription ?? ""}
        maxLength={200}
        rows={3}
        error={errors.seoDescription}
        hint="Optional. Up to 200 characters."
        onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
      />
      <Switch
        label="Published"
        checked={form.isPublished}
        onChange={(v) => setForm({ ...form, isPublished: v })}
        hint="Unpublished categories are hidden from the website."
      />
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="primary" loading={busy}>
          {category ? "Save category" : "Create category"}
        </Button>
      </div>
    </form>
  );
}

export function CategoriesView() {
  const cats = useCategories();
  const update = useUpdateCategory();
  const reorder = useReorderCategories();
  const remove = useDeleteCategory();
  const { toast } = useToast();
  const [editing, setEditing] = useState<AdminCategory | "new" | null>(null);
  const [gallery, setGallery] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminCategory | null>(null);
  const [list, setOrder] = useOptimisticList(cats.data);

  async function onReorder(ids: string[]) {
    const byId = new Map(list.map((c) => [c.id, c]));
    setOrder(ids.map((id) => byId.get(id)).filter((c): c is AdminCategory => !!c));
    try {
      await reorder.mutateAsync(ids);
    } catch (err) {
      setOrder(null);
      toast({ title: "Could not reorder", description: errorMessage(err) });
    }
  }

  async function togglePublished(c: AdminCategory, isPublished: boolean) {
    try {
      await update.mutateAsync({ id: c.id, body: { isPublished } });
      toast({ title: isPublished ? `${c.name} published` : `${c.name} unpublished` });
    } catch (err) {
      toast({ title: "Could not update", description: errorMessage(err) });
    }
  }

  async function onDelete() {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.id);
      toast({ title: "Category deleted" });
    } catch (err) {
      toast({
        title: "Could not delete the category",
        description:
          err instanceof AdminApiError && err.status === 409
            ? "Delete or move its items first."
            : errorMessage(err),
      });
    }
    setDeleting(null);
  }

  const galleryCategory = list.find((c) => c.id === gallery) ?? null;

  return (
    <>
      <PageHeader
        title="Categories"
        description="The product categories shown on the website. Drag to reorder, or use the arrows."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            New category
          </Button>
        }
      />
      <QueryState isLoading={cats.isPending} error={cats.error} onRetry={() => cats.refetch()}>
        {list.length === 0 ? (
          <EmptyState>No categories yet.</EmptyState>
        ) : (
          <SortableList
            label="Categories"
            items={list}
            getId={(c) => c.id}
            getLabel={(c) => c.name}
            disabled={reorder.isPending}
            onReorder={onReorder}
            renderItem={(c) => {
              const Icon = categoryIcons[c.iconKey];
              return (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-2 py-2 sm:px-3">
                  <Icon
                    aria-hidden="true"
                    className="size-5 shrink-0 text-gold-700"
                    strokeWidth={1.25}
                  />
                  <div className="min-w-40 flex-1">
                    <p className="font-semibold text-ink-900">{c.name}</p>
                    <p className="text-sm text-ink-500">
                      {c.itemCount} {c.itemCount === 1 ? "item" : "items"}, {c.media.length}{" "}
                      {c.media.length === 1 ? "photograph" : "photographs"}
                    </p>
                  </div>
                  <Badge tone={c.isPublished ? "gold" : "neutral"}>
                    {c.isPublished ? "Published" : "Draft"}
                  </Badge>
                  <Switch
                    label={`Publish ${c.name}`}
                    checked={c.isPublished}
                    onChange={(v) => togglePublished(c, v)}
                    disabled={update.isPending}
                  />
                  <div className="flex gap-2">
                    <Button onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}>
                      <Pencil aria-hidden="true" className="size-4" />
                      Edit
                    </Button>
                    <Button onClick={() => setGallery(c.id)} aria-label={`Gallery for ${c.name}`}>
                      Gallery
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => setDeleting(c)}
                      aria-label={`Delete ${c.name}`}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              );
            }}
          />
        )}
      </QueryState>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "New category" : "Edit category"}
        side
      >
        {editing !== null ? (
          <CategoryForm
            key={editing === "new" ? "new" : editing.id}
            category={editing === "new" ? null : editing}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Dialog>

      <Dialog
        open={galleryCategory !== null}
        onClose={() => setGallery(null)}
        title={galleryCategory ? `${galleryCategory.name}: gallery` : "Gallery"}
        side
      >
        {galleryCategory ? (
          <GalleryManager
            kind="categories"
            ownerId={galleryCategory.id}
            media={galleryCategory.media}
          />
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.name ?? "category"}?`}
        description="This cannot be undone. A category that still has items cannot be deleted."
        confirmLabel="Delete category"
        busy={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={onDelete}
      />
    </>
  );
}
