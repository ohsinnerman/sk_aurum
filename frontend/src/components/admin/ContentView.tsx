"use client";

import { useMemo, useState } from "react";
import { CONTENT_GROUPS, CONTENT_META, metaFor } from "@/lib/admin/content-meta";
import { useContentBlocks } from "@/lib/admin/hooks";
import { useUnsavedGuard } from "@/lib/admin/useUnsavedGuard";
import { cn } from "@/lib/utils";
import { ContentEditor } from "./ContentEditor";
import { ConfirmDialog, EmptyState, PageHeader, QueryState, SelectField } from "./ui";

const DEFAULT_KEY = "home.hero.tagline";

export function ContentView() {
  const blocks = useContentBlocks();
  const [selected, setSelected] = useState<string>(() => {
    if (typeof window === "undefined") return DEFAULT_KEY;
    const k = new URLSearchParams(window.location.search).get("key");
    return k && metaFor(k) ? k : DEFAULT_KEY;
  });
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedGuard(dirty);

  const byKey = useMemo(() => new Map((blocks.data ?? []).map((b) => [b.key, b])), [blocks.data]);
  const block = byKey.get(selected);
  const meta = metaFor(selected);

  function choose(key: string) {
    if (key === selected) return;
    if (dirty) setPendingKey(key);
    else setSelected(key);
  }

  return (
    <>
      <PageHeader
        title="Content"
        description="Edit the words on the website. Changes go live when you press Publish."
      />
      <QueryState
        isLoading={blocks.isPending}
        error={blocks.error}
        onRetry={() => blocks.refetch()}
      >
        <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
          <SelectField
            label="Choose what to edit"
            className="lg:hidden"
            value={selected}
            onChange={(e) => choose(e.target.value)}
          >
            {CONTENT_GROUPS.map((group) => (
              <optgroup key={group} label={group}>
                {CONTENT_META.filter((m) => m.group === group).map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </SelectField>
          <nav
            aria-label="Content keys"
            className="hidden lg:block lg:max-h-[calc(100dvh-14rem)] lg:overflow-y-auto"
          >
            {CONTENT_GROUPS.map((group) => {
              const entries = CONTENT_META.filter((m) => m.group === group);
              return (
                <section key={group} aria-labelledby={`grp-${group}`} className="mb-5">
                  <h2
                    id={`grp-${group}`}
                    className="mb-1 px-3 font-sans! text-xs font-semibold tracking-wider text-gold-800 uppercase"
                  >
                    {group}
                  </h2>
                  <ul>
                    {entries.map((m) => (
                      <li key={m.key}>
                        <button
                          type="button"
                          onClick={() => choose(m.key)}
                          aria-current={selected === m.key ? "true" : undefined}
                          className={cn(
                            "flex min-h-11 w-full items-center rounded-sm border-l-2 px-3 text-left text-sm transition-colors duration-fast",
                            selected === m.key
                              ? "border-gold-500 bg-paper-100 font-semibold text-ink-900"
                              : "border-transparent text-ink-500 hover:bg-paper-100 hover:text-ink-900",
                            !byKey.has(m.key) && "italic",
                          )}
                        >
                          {m.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </nav>

          <div className="min-w-0">
            {block && meta ? (
              <ContentEditor
                key={`${block.key}:${block.updatedAt}`}
                block={block}
                meta={meta}
                onDirtyChange={setDirty}
              />
            ) : (
              <EmptyState>
                This block has not been created yet. Ask the site owner to run the database seed.
              </EmptyState>
            )}
          </div>
        </div>
      </QueryState>

      <ConfirmDialog
        open={pendingKey !== null}
        title="Discard unsaved changes?"
        description="You have edits that are not saved. If you switch now they will be lost."
        confirmLabel="Discard and switch"
        onClose={() => setPendingKey(null)}
        onConfirm={() => {
          if (pendingKey) setSelected(pendingKey);
          setDirty(false);
          setPendingKey(null);
        }}
      />
      <ConfirmDialog
        open={guard.pendingHref !== null}
        title="Leave without saving?"
        description="You have edits that are not saved. If you leave now they will be lost."
        confirmLabel="Leave page"
        onClose={guard.cancel}
        onConfirm={guard.confirm}
      />
    </>
  );
}
