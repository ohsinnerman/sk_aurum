"use client";

import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/admin/api";
import { useReorderGallery } from "@/lib/admin/hooks";
import type { AdminMedia } from "@/lib/admin/types";
import { MediaCard, MediaUploader } from "./MediaParts";
import { SortableList } from "./SortableList";
import { EmptyState } from "./ui";

/** Gallery for one category or item: upload, reorder (the first photograph is the cover), edit alt, delete. */
export function GalleryManager({
  kind,
  ownerId,
  media,
}: {
  kind: "categories" | "items";
  ownerId: string;
  media: AdminMedia[];
}) {
  const reorder = useReorderGallery(kind);
  const { toast } = useToast();

  async function onReorder(ids: string[]) {
    try {
      await reorder.mutateAsync({ id: ownerId, ids });
    } catch (err) {
      toast({ title: "Could not reorder", description: errorMessage(err) });
    }
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby={`gal-${ownerId}`}>
        <h3 id={`gal-${ownerId}`} className="font-display text-xl text-ink-900">
          Photographs
        </h3>
        <p className="mt-1 mb-3 text-sm text-ink-500">
          The first photograph is the cover. Drag, or use the arrows, to reorder.
        </p>
        {media.length === 0 ? (
          <EmptyState>No photographs yet.</EmptyState>
        ) : (
          <SortableList
            label="Gallery photographs"
            layout="grid"
            items={media}
            getId={(m) => m.id}
            getLabel={(m) => m.alt}
            disabled={reorder.isPending}
            onReorder={onReorder}
            renderItem={(m) => <MediaCard media={m} compact />}
          />
        )}
      </section>
      <section aria-labelledby={`up-${ownerId}`}>
        <h3 id={`up-${ownerId}`} className="mb-3 font-display text-xl text-ink-900">
          Add a photograph
        </h3>
        <MediaUploader
          {...(kind === "categories" ? { categoryId: ownerId } : { itemId: ownerId })}
        />
      </section>
    </div>
  );
}
