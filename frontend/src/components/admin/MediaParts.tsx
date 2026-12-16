"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useId, useRef, useState, type DragEvent } from "react";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/admin/api";
import { useDeleteMedia, useUpdateMediaAlt, useUploadMedia } from "@/lib/admin/hooks";
import {
  ALLOWED_IMAGE_TYPES,
  ALT_MAX,
  formatBytes,
  validateUpload,
} from "@/lib/admin/media-validate";
import type { AdminMedia } from "@/lib/admin/types";
import { cn } from "@/lib/utils";
import { Button, ConfirmDialog, IconButton, TextField } from "./ui";

/** Smallest variant that is still sharp in a grid cell. */
export function thumbOf(m: AdminMedia): string {
  const sorted = [...m.variants].sort((a, b) => a.width - b.width);
  return (sorted.find((v) => v.width >= 400) ?? sorted[0])?.url ?? m.url;
}

/**
 * Drag-and-drop zone and file picker. Alt text is required before the Upload button works; type and size are
 * checked here as well as on the server. Before sending, the photo is rotated upright, scaled to 2400 px at most and
 * re-encoded in the browser (lib/admin/image-prep.ts). Cropping is not implemented.
 */
export function MediaUploader({
  categoryId,
  itemId,
  onUploaded,
}: {
  categoryId?: string;
  itemId?: string;
  onUploaded?: (m: AdminMedia) => void;
}) {
  const upload = useUploadMedia();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const altId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const check = validateUpload(file, alt);

  function pick(f: File | undefined | null) {
    setServerError(null);
    setSubmitted(false);
    setFile(f ?? null);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    pick(e.dataTransfer.files[0]);
  }

  async function onUpload() {
    setSubmitted(true);
    setServerError(null);
    if (!check.ok || !file) return;
    try {
      const media = await upload.mutateAsync({ file, alt: alt.trim(), categoryId, itemId });
      toast({
        title: "Photograph uploaded",
        description: "Press Publish to show it on the website.",
      });
      onUploaded?.(media);
      setFile(null);
      setAlt("");
      setSubmitted(false);
      if (inputRef.current) inputRef.current.value = "";
    } catch (err) {
      setServerError(errorMessage(err));
    }
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center gap-3 rounded-sm border border-dashed px-4 py-8 text-center transition-colors duration-fast",
          dragging ? "border-gold-600 bg-gold-300/20" : "border-ink-500 bg-paper-100",
        )}
      >
        <ImagePlus aria-hidden="true" className="size-8 text-gold-700" strokeWidth={1.25} />
        <p className="text-sm text-ink-900">Drag a photograph here, or choose one.</p>
        <p className="text-xs text-ink-500">JPEG, PNG, WebP or AVIF. Up to 5 MB.</p>
        <input
          ref={inputRef}
          id={`${altId}-file`}
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join(",")}
          aria-label="Photograph file"
          aria-describedby={submitted && check.fileError ? `${altId}-file-error` : undefined}
          aria-invalid={submitted && check.fileError ? true : undefined}
          onChange={(e) => pick(e.target.files?.[0])}
          className="block w-full max-w-xs text-sm text-ink-900 file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-sm file:border file:border-ink-900 file:bg-paper-50 file:px-4 file:py-2 file:text-sm file:font-semibold"
        />
        {file ? (
          <p className="text-sm text-ink-900">
            Selected: <span className="font-semibold">{file.name}</span> ({formatBytes(file.size)})
          </p>
        ) : null}
        {(submitted || file) && check.fileError ? (
          <p id={`${altId}-file-error`} role="alert" className="text-sm text-gold-800">
            {check.fileError}
          </p>
        ) : null}
      </div>

      <TextField
        label="Alt text (describe the photograph)"
        required
        maxLength={ALT_MAX + 50}
        value={alt}
        onChange={(e) => setAlt(e.target.value)}
        error={submitted ? check.altError : null}
        hint="Read aloud by screen readers and shown if the image cannot load."
      />
      {serverError ? (
        <p role="alert" className="text-sm text-gold-800">
          {serverError}
        </p>
      ) : null}
      <Button variant="primary" onClick={onUpload} loading={upload.isPending}>
        Upload photograph
      </Button>
    </div>
  );
}

/** A photograph with an inline alt-text editor and a delete button. */
export function MediaCard({ media, compact }: { media: AdminMedia; compact?: boolean }) {
  const update = useUpdateMediaAlt();
  const del = useDeleteMedia();
  const { toast } = useToast();
  const [alt, setAlt] = useState(media.alt);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function saveAlt() {
    if (alt.trim() === "") {
      setError("Alt text is required.");
      return;
    }
    setError(null);
    try {
      await update.mutateAsync({ id: media.id, alt: alt.trim() });
      toast({ title: "Alt text saved" });
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function remove() {
    try {
      await del.mutateAsync(media.id);
      toast({ title: "Photograph deleted" });
      setConfirming(false);
    } catch (err) {
      setConfirming(false);
      toast({ title: "Could not delete", description: errorMessage(err) });
    }
  }

  return (
    <div className="flex h-full flex-col bg-paper-50">
      {/* eslint-disable-next-line @next/next/no-img-element -- admin previews come from the API/CDN origin; next/image would need every host allow-listed */}
      <img
        src={thumbOf(media)}
        alt={media.alt}
        width={media.width}
        height={media.height}
        loading="lazy"
        className={cn(
          "w-full bg-paper-100 object-cover",
          compact ? "aspect-square" : "aspect-[4/3]",
        )}
      />
      <div className="flex flex-1 flex-col gap-2 p-3">
        <TextField
          label="Alt text"
          value={alt}
          maxLength={ALT_MAX + 50}
          onChange={(e) => setAlt(e.target.value)}
          error={error}
        />
        <p className="text-xs text-ink-500">
          {media.width} x {media.height}, {formatBytes(media.bytes)}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-2">
          <Button
            onClick={saveAlt}
            loading={update.isPending}
            disabled={alt.trim() === media.alt}
            aria-label={`Save alt text for ${media.alt}`}
          >
            Save alt
          </Button>
          <IconButton label={`Delete photograph ${media.alt}`} onClick={() => setConfirming(true)}>
            <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.5} />
          </IconButton>
        </div>
      </div>
      <ConfirmDialog
        open={confirming}
        title="Delete this photograph?"
        description="It is removed from the website and cannot be recovered."
        confirmLabel="Delete photograph"
        busy={del.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={remove}
      />
    </div>
  );
}
