"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Markdown } from "@/components/ui/Markdown";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/admin/api";
import {
  LEGAL_REVIEW_NOTE,
  fromDraft,
  isPrivacyKey,
  sameDraft,
  toDraft,
  validateDraft,
  type ContentKeyMeta,
  type DraftValue,
} from "@/lib/admin/content-meta";
import { formatDateTime } from "@/lib/admin/format";
import { useSaveContent } from "@/lib/admin/hooks";
import { moveItem } from "@/lib/admin/reorder";
import type { ContentBlock, StepValue } from "@/lib/admin/types";
import { Button, Card, IconButton, Notice, TextAreaField, TextField } from "./ui";

function ListEditor({
  value,
  onChange,
  meta,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  meta: ContentKeyMeta;
}) {
  const full = meta.maxItems !== undefined && value.length >= meta.maxItems;
  return (
    <div>
      <ul className="space-y-3">
        {value.map((entry, i) => (
          <li key={i} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <TextField
                label={`Entry ${i + 1}`}
                value={entry}
                maxLength={meta.max * 2}
                onChange={(e) => onChange(value.map((v, j) => (j === i ? e.target.value : v)))}
              />
            </div>
            <div className="mt-7 flex shrink-0">
              <IconButton
                label={`Move entry ${i + 1} up`}
                disabled={i === 0}
                onClick={() => onChange(moveItem(value, i, i - 1))}
              >
                <ArrowUp aria-hidden="true" className="size-4" />
              </IconButton>
              <IconButton
                label={`Move entry ${i + 1} down`}
                disabled={i === value.length - 1}
                onClick={() => onChange(moveItem(value, i, i + 1))}
              >
                <ArrowDown aria-hidden="true" className="size-4" />
              </IconButton>
              <IconButton
                label={`Remove entry ${i + 1}`}
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                <Trash2 aria-hidden="true" className="size-4" />
              </IconButton>
            </div>
          </li>
        ))}
      </ul>
      <Button className="mt-4" disabled={full} onClick={() => onChange([...value, ""])}>
        <Plus aria-hidden="true" className="size-4" />
        Add entry
      </Button>
      {full ? (
        <p className="mt-2 text-sm text-ink-500">The limit is {meta.maxItems} entries.</p>
      ) : null}
    </div>
  );
}

function StepsEditor({
  value,
  onChange,
  meta,
}: {
  value: StepValue[];
  onChange: (v: StepValue[]) => void;
  meta: ContentKeyMeta;
}) {
  const full = meta.maxItems !== undefined && value.length >= meta.maxItems;
  const patch = (i: number, p: Partial<StepValue>) =>
    onChange(value.map((s, j) => (j === i ? { ...s, ...p } : s)));
  return (
    <div>
      <ol className="space-y-4">
        {value.map((step, i) => (
          <li key={i}>
            <Card as="div" className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink-900">Step {i + 1}</p>
                <div className="flex">
                  <IconButton
                    label={`Move step ${i + 1} up`}
                    disabled={i === 0}
                    onClick={() => onChange(moveItem(value, i, i - 1))}
                  >
                    <ArrowUp aria-hidden="true" className="size-4" />
                  </IconButton>
                  <IconButton
                    label={`Move step ${i + 1} down`}
                    disabled={i === value.length - 1}
                    onClick={() => onChange(moveItem(value, i, i + 1))}
                  >
                    <ArrowDown aria-hidden="true" className="size-4" />
                  </IconButton>
                  <IconButton
                    label={`Remove step ${i + 1}`}
                    onClick={() => onChange(value.filter((_, j) => j !== i))}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </IconButton>
                </div>
              </div>
              <TextField
                label={`Step ${i + 1} title`}
                value={step.title}
                maxLength={(meta.titleMax ?? 100) * 2}
                onChange={(e) => patch(i, { title: e.target.value })}
              />
              <TextAreaField
                label={`Step ${i + 1} description`}
                value={step.body}
                maxLength={meta.max * 2}
                onChange={(e) => patch(i, { body: e.target.value })}
              />
            </Card>
          </li>
        ))}
      </ol>
      <Button
        className="mt-4"
        disabled={full}
        onClick={() => onChange([...value, { title: "", body: "" }])}
      >
        <Plus aria-hidden="true" className="size-4" />
        Add step
      </Button>
    </div>
  );
}

/**
 * Editor for one content key. The control follows the value type: text (single line), Markdown (textarea with live
 * preview), list (add, remove, reorder) and steps (title and description pairs). Validation mirrors the API.
 */
export function ContentEditor({
  block,
  meta,
  onDirtyChange,
}: {
  block: ContentBlock;
  meta: ContentKeyMeta;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const save = useSaveContent();
  const { toast } = useToast();
  const original = useMemo(() => toDraft(meta.kind, block.value), [meta.kind, block.value]);
  const [draft, setDraft] = useState<DraftValue>(original);
  const [showErrors, setShowErrors] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const dirty = !sameDraft(draft, original);
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);

  const problems = validateDraft(meta, draft);

  async function onSave() {
    setShowErrors(true);
    setServerError(null);
    if (problems.length > 0) return;
    try {
      await save.mutateAsync({ key: block.key, value: fromDraft(meta.kind, draft) });
      toast({
        title: "Saved",
        description: `${meta.label} saved. Press Publish to show it on the website.`,
      });
      setShowErrors(false);
    } catch (err) {
      setServerError(errorMessage(err));
    }
  }

  const text = typeof draft === "string" ? draft : "";
  const fieldError = showErrors && problems.length > 0 ? problems[0] : undefined;

  return (
    <div>
      <div className="mb-4">
        <h2 className="font-display text-3xl text-ink-900">{meta.label}</h2>
        <p className="mt-1 font-mono text-xs text-ink-500">
          {block.key} · last saved {formatDateTime(block.updatedAt)}
          {block.updatedBy ? ` by ${block.updatedBy}` : ""}
        </p>
      </div>

      {isPrivacyKey(block.key) ? (
        <div className="mb-4">
          <Notice tone="warning" title="Legal review needed">
            {LEGAL_REVIEW_NOTE}
          </Notice>
        </div>
      ) : null}

      {meta.kind === "text" ? (
        <TextField
          label={meta.label}
          value={text}
          onChange={(e) => setDraft(e.target.value)}
          error={fieldError}
          hint={`${text.length} of ${meta.max} characters`}
        />
      ) : null}

      {meta.kind === "date" ? (
        <TextField
          label={meta.label}
          value={text}
          placeholder="YYYY-MM-DD"
          onChange={(e) => setDraft(e.target.value)}
          error={fieldError}
          hint={meta.hint}
        />
      ) : null}

      {meta.kind === "markdown" ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <TextAreaField
            label="Markdown"
            value={text}
            rows={16}
            spellCheck
            onChange={(e) => setDraft(e.target.value)}
            error={fieldError}
            hint={`${text.length} of ${meta.max} characters. Use ## for headings, - for bullets, **bold** and *italic*.`}
          />
          <div>
            <p className="mb-1.5 text-sm font-semibold text-ink-900" id="preview-label">
              Preview
            </p>
            <div
              role="region"
              aria-labelledby="preview-label"
              className="max-h-[32rem] min-h-28 overflow-y-auto rounded-sm border border-paper-200 bg-paper-100 p-4"
            >
              {text.trim() ? (
                <Markdown source={text} className="max-w-none text-base" />
              ) : (
                <p className="text-ink-500">Nothing to preview yet.</p>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {meta.kind === "list" ? (
        <ListEditor
          value={Array.isArray(draft) ? (draft as string[]) : []}
          meta={meta}
          onChange={setDraft}
        />
      ) : null}
      {meta.kind === "steps" ? (
        <StepsEditor
          value={Array.isArray(draft) ? (draft as StepValue[]) : []}
          meta={meta}
          onChange={setDraft}
        />
      ) : null}

      {(meta.kind === "list" || meta.kind === "steps") && showErrors && problems.length > 0 ? (
        <div className="mt-4">
          <Notice tone="error" title="Please fix these first">
            <ul className="list-disc pl-5">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </Notice>
        </div>
      ) : null}
      {serverError ? (
        <div className="mt-4">
          <Notice tone="error" title="Could not save">
            {serverError}
          </Notice>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={onSave} loading={save.isPending} disabled={!dirty}>
          Save
        </Button>
        <Button disabled={!dirty || save.isPending} onClick={() => setDraft(original)}>
          Discard changes
        </Button>
        {dirty ? <p className="text-sm text-gold-800">You have unsaved changes.</p> : null}
      </div>
    </div>
  );
}
