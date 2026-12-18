"use client";

import { Download, Pencil, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/Toast";
import { AdminApiError, downloadFile, errorMessage } from "@/lib/admin/api";
import { formatDateTime } from "@/lib/admin/format";
import {
  useCreateOpening,
  useDeleteOpening,
  useInterests,
  useOpenings,
  useUpdateOpening,
} from "@/lib/admin/hooks";
import type { AdminOpening, OpeningInput } from "@/lib/admin/types";
import {
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  Notice,
  PageHeader,
  Pagination,
  QueryState,
  Switch,
  TableWrap,
  TextAreaField,
  TextField,
  td,
  th,
} from "./ui";

function OpeningForm({ opening, onDone }: { opening: AdminOpening | null; onDone: () => void }) {
  const create = useCreateOpening();
  const update = useUpdateOpening();
  const { toast } = useToast();
  const [form, setForm] = useState<OpeningInput>({
    title: opening?.title ?? "",
    location: opening?.location ?? "",
    type: opening?.type ?? "",
    description: opening?.description ?? "",
    isActive: opening?.isActive ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (form.title.trim().length < 2) next.title = "Enter a title of at least 2 characters.";
    if (form.location.trim() === "") next.location = "Enter a location.";
    if (form.type.trim() === "") next.type = "Enter a type, for example Full-time.";
    if (form.description.trim() === "") next.description = "Enter a description.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;
    const body: OpeningInput = {
      ...form,
      title: form.title.trim(),
      location: form.location.trim(),
      type: form.type.trim(),
      description: form.description.trim(),
    };
    try {
      if (opening) await update.mutateAsync({ id: opening.id, body });
      else await create.mutateAsync(body);
      toast({ title: opening ? "Opening saved" : "Opening created" });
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
        label="Title"
        required
        data-autofocus
        value={form.title}
        maxLength={120}
        error={errors.title}
        onChange={(e) => setForm({ ...form, title: e.target.value })}
      />
      <TextField
        label="Location"
        required
        value={form.location}
        maxLength={120}
        error={errors.location}
        onChange={(e) => setForm({ ...form, location: e.target.value })}
      />
      <TextField
        label="Type"
        required
        value={form.type}
        maxLength={60}
        hint="For example Full-time, Part-time or Internship."
        error={errors.type}
        onChange={(e) => setForm({ ...form, type: e.target.value })}
      />
      <TextAreaField
        label="Description"
        required
        rows={6}
        value={form.description}
        maxLength={4000}
        error={errors.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
      />
      <Switch
        label="Active"
        checked={form.isActive}
        onChange={(v) => setForm({ ...form, isActive: v })}
        hint="Inactive openings are hidden from the website."
      />
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <Button onClick={onDone}>Cancel</Button>
        <Button type="submit" variant="primary" loading={create.isPending || update.isPending}>
          {opening ? "Save opening" : "Create opening"}
        </Button>
      </div>
    </form>
  );
}

export function CareersView() {
  const openings = useOpenings();
  const update = useUpdateOpening();
  const remove = useDeleteOpening();
  const [interestPage, setInterestPage] = useState(1);
  const interests = useInterests(interestPage);
  const { toast } = useToast();
  const [editing, setEditing] = useState<AdminOpening | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminOpening | null>(null);
  const [exporting, setExporting] = useState(false);

  async function toggle(o: AdminOpening, isActive: boolean) {
    try {
      await update.mutateAsync({ id: o.id, body: { isActive } });
      toast({ title: isActive ? `${o.title} is now active` : `${o.title} is now hidden` });
    } catch (err) {
      toast({ title: "Could not update", description: errorMessage(err) });
    }
  }

  async function onDelete() {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.id);
      toast({ title: "Opening deleted", description: "Interests already received are kept." });
    } catch (err) {
      toast({ title: "Could not delete", description: errorMessage(err) });
    }
    setDeleting(null);
  }

  async function onExport() {
    setExporting(true);
    try {
      await downloadFile("/admin/careers/interests/export.csv", "career-interests.csv");
    } catch (err) {
      toast({ title: "Export failed", description: errorMessage(err) });
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Careers"
        description="Job openings shown on the Careers page, and the interest people have sent."
        actions={
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            New opening
          </Button>
        }
      />

      <section aria-labelledby="openings-h">
        <h2 id="openings-h" className="mb-3 font-display text-2xl text-ink-900">
          Openings
        </h2>
        <QueryState
          isLoading={openings.isPending}
          error={openings.error}
          onRetry={() => openings.refetch()}
        >
          {(openings.data ?? []).length === 0 ? (
            <EmptyState>No openings yet.</EmptyState>
          ) : (
            <TableWrap label="Openings">
              <table className="w-full min-w-[40rem] border-collapse">
                <caption className="sr-only">Job openings</caption>
                <thead>
                  <tr>
                    <th scope="col" className={th}>
                      Title
                    </th>
                    <th scope="col" className={th}>
                      Location
                    </th>
                    <th scope="col" className={th}>
                      Type
                    </th>
                    <th scope="col" className={th}>
                      Interests
                    </th>
                    <th scope="col" className={th}>
                      Active
                    </th>
                    <th scope="col" className={th}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(openings.data ?? []).map((o) => (
                    <tr key={o.id}>
                      <th scope="row" className={`${td} text-left font-semibold`}>
                        {o.title}
                      </th>
                      <td className={td}>{o.location}</td>
                      <td className={td}>{o.type}</td>
                      <td className={`${td} tabular`}>{o.interestCount}</td>
                      <td className={td}>
                        <Switch
                          label={`Active: ${o.title}`}
                          checked={o.isActive}
                          disabled={update.isPending}
                          onChange={(v) => toggle(o, v)}
                        />
                      </td>
                      <td className={td}>
                        <div className="flex gap-2">
                          <Button onClick={() => setEditing(o)} aria-label={`Edit ${o.title}`}>
                            <Pencil aria-hidden="true" className="size-4" />
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            onClick={() => setDeleting(o)}
                            aria-label={`Delete ${o.title}`}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </QueryState>
      </section>

      <section aria-labelledby="interests-h" className="mt-12">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="interests-h" className="font-display text-2xl text-ink-900">
            Interests received
          </h2>
          <Button onClick={onExport} loading={exporting}>
            <Download aria-hidden="true" className="size-4" />
            Export CSV
          </Button>
        </div>
        <QueryState
          isLoading={interests.isPending}
          error={interests.error}
          onRetry={() => interests.refetch()}
        >
          {(interests.data?.items ?? []).length === 0 ? (
            <EmptyState>No careers interest yet.</EmptyState>
          ) : (
            <TableWrap label="Careers interests">
              <table className="w-full min-w-[48rem] border-collapse">
                <caption className="sr-only">Careers interests, newest first</caption>
                <thead>
                  <tr>
                    <th scope="col" className={th}>
                      Name
                    </th>
                    <th scope="col" className={th}>
                      Email
                    </th>
                    <th scope="col" className={th}>
                      Role
                    </th>
                    <th scope="col" className={th}>
                      Message
                    </th>
                    <th scope="col" className={th}>
                      Received
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {interests.data?.items.map((i) => (
                    <tr key={i.id}>
                      <th scope="row" className={`${td} text-left font-semibold`}>
                        {i.name}
                      </th>
                      <td className={td}>{i.email}</td>
                      <td className={td}>{i.openingTitle ?? i.roleInterest}</td>
                      <td className={`${td} max-w-xs`}>
                        <span className="line-clamp-3">{i.message}</span>
                      </td>
                      <td className={`${td} whitespace-nowrap`}>{formatDateTime(i.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
          {interests.data ? (
            <Pagination
              page={interestPage}
              pageSize={20}
              total={interests.data.meta.total}
              onPage={setInterestPage}
            />
          ) : null}
        </QueryState>
      </section>

      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "New opening" : "Edit opening"}
        side
      >
        {editing !== null ? (
          <OpeningForm
            key={editing === "new" ? "new" : editing.id}
            opening={editing === "new" ? null : editing}
            onDone={() => setEditing(null)}
          />
        ) : null}
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.title ?? "opening"}?`}
        description="Interests already received for it are kept."
        confirmLabel="Delete opening"
        busy={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={onDelete}
      />
    </>
  );
}
