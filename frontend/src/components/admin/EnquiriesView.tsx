"use client";

import { Download, RefreshCw, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useToast } from "@/components/ui/Toast";
import { downloadFile, errorMessage } from "@/lib/admin/api";
import { formatDateTime } from "@/lib/admin/format";
import {
  useDeleteByEmail,
  useEnquiries,
  useRetryEmails,
  useSetEnquiryStatus,
} from "@/lib/admin/hooks";
import type { AdminEnquiry, EnquiryStatus } from "@/lib/admin/types";
import { STATUS_LABEL, StatusBadge } from "./EnquiryParts";
import { useUser } from "./user-context";
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  Notice,
  PageHeader,
  Pagination,
  QueryState,
  SelectField,
  TableWrap,
  TextField,
  td,
  th,
} from "./ui";

const STATUSES: EnquiryStatus[] = ["NEW", "READ", "REPLIED", "ARCHIVED"];
const PAGE_SIZE = 20;

function DeleteByEmailDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const del = useDeleteByEmail();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const normalized = email.trim().toLowerCase();
  const phrase = "DELETE";
  const ready = normalized !== "" && typed === phrase;

  function close() {
    setEmail("");
    setTyped("");
    setError(null);
    onClose();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!ready) return;
    setError(null);
    try {
      const r = await del.mutateAsync(normalized);
      toast({
        title: "Personal data deleted",
        description: `${r.enquiriesDeleted} enquiries and ${r.careerInterestsDeleted} careers interests removed for ${normalized}.`,
      });
      close();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Delete data by email"
      description="Privacy request: permanently deletes every enquiry and careers interest from this email address."
    >
      <form method="post" onSubmit={onSubmit} className="space-y-4" noValidate>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <TextField
          label="Email address to erase"
          type="email"
          value={email}
          data-autofocus
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label={`Type ${phrase} to confirm`}
          value={typed}
          autoComplete="off"
          onChange={(e) => setTyped(e.target.value)}
          hint="This cannot be undone."
        />
        <div className="flex justify-end gap-3">
          <Button onClick={close}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!ready} loading={del.isPending}>
            Delete permanently
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function EnquiryDrawer({
  enquiry,
  onClose,
  onStatus,
  busy,
}: {
  enquiry: AdminEnquiry | null;
  onClose: () => void;
  onStatus: (id: string, status: EnquiryStatus) => void;
  busy: boolean;
}) {
  return (
    <Dialog open={enquiry !== null} onClose={onClose} title={enquiry?.name ?? "Enquiry"} side>
      {enquiry ? (
        <div className="space-y-5">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-ink-500">Email</dt>
            <dd>
              <a
                className="text-gold-700 underline underline-offset-4"
                href={`mailto:${enquiry.email}`}
              >
                {enquiry.email}
              </a>
            </dd>
            <dt className="text-ink-500">Phone</dt>
            <dd>{enquiry.phone ?? "Not given"}</dd>
            <dt className="text-ink-500">Category</dt>
            <dd>{enquiry.categoryName ?? "Not chosen"}</dd>
            <dt className="text-ink-500">Source</dt>
            <dd>{enquiry.source === "FORM" ? "Contact form" : "WhatsApp click"}</dd>
            <dt className="text-ink-500">Received</dt>
            <dd>{formatDateTime(enquiry.createdAt)}</dd>
            <dt className="text-ink-500">Confirmation email</dt>
            <dd>{enquiry.consentAck ? "Sender asked for one" : "Not requested"}</dd>
            <dt className="text-ink-500">Owner email</dt>
            <dd>
              {enquiry.emailFailed ? (
                <Badge tone="alert">Failed after {enquiry.emailAttempts} attempts</Badge>
              ) : (
                "Sent"
              )}
            </dd>
          </dl>
          <div>
            <h3 className="mb-1 text-sm font-semibold text-ink-900">Message</h3>
            <p className="rounded-sm border border-paper-200 bg-paper-100 p-3 text-sm whitespace-pre-wrap text-ink-900">
              {enquiry.message}
            </p>
          </div>
          <SelectField
            label="Status"
            value={enquiry.status}
            disabled={busy}
            onChange={(e) => onStatus(enquiry.id, e.target.value as EnquiryStatus)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </SelectField>
        </div>
      ) : null}
    </Dialog>
  );
}

export function EnquiriesView() {
  const user = useUser();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<EnquiryStatus | "">("");
  const [searchInput, setSearchInput] = useState("");
  const [q, setQ] = useState("");
  const list = useEnquiries({ page, status, q });
  const setEnquiryStatus = useSetEnquiryStatus();
  const retry = useRetryEmails();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [erasing, setErasing] = useState(false);
  const [exporting, setExporting] = useState(false);

  const rows = list.data?.items ?? [];
  const selected = rows.find((r) => r.id === selectedId) ?? null;
  const failedCount = rows.filter((r) => r.emailFailed).length;

  async function changeStatus(id: string, next: EnquiryStatus) {
    try {
      await setEnquiryStatus.mutateAsync({ id, status: next });
      toast({ title: `Marked as ${STATUS_LABEL[next].toLowerCase()}` });
    } catch (err) {
      toast({ title: "Could not change status", description: errorMessage(err) });
    }
  }

  async function onExport() {
    setExporting(true);
    try {
      await downloadFile("/admin/enquiries/export.csv", "enquiries.csv", { status, q });
    } catch (err) {
      toast({ title: "Export failed", description: errorMessage(err) });
    } finally {
      setExporting(false);
    }
  }

  async function onRetry() {
    try {
      const r = await retry.mutateAsync();
      toast({
        title: r.attempted === 0 ? "No failed emails to retry" : "Retry finished",
        description:
          r.attempted === 0 ? undefined : `${r.succeeded} sent, ${r.failed} still failing.`,
      });
    } catch (err) {
      toast({ title: "Retry failed", description: errorMessage(err) });
    }
  }

  function onSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setQ(searchInput.trim());
  }

  return (
    <>
      <PageHeader
        title="Enquiries"
        description="Messages sent through the contact form. Newest first."
        actions={
          <>
            <Button onClick={onExport} loading={exporting}>
              <Download aria-hidden="true" className="size-4" />
              Export CSV
            </Button>
            <Button onClick={onRetry} loading={retry.isPending}>
              <RefreshCw aria-hidden="true" className="size-4" />
              Retry failed emails
            </Button>
            {user.role === "OWNER" ? (
              <Button variant="danger" onClick={() => setErasing(true)}>
                <Trash2 aria-hidden="true" className="size-4" />
                Delete by email
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-[14rem_1fr]">
        <SelectField
          label="Status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as EnquiryStatus | "");
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </SelectField>
        <form method="post" onSubmit={onSearch} role="search" className="flex items-end gap-2">
          <TextField
            label="Search name or email"
            type="search"
            className="flex-1"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <Button type="submit">Search</Button>
        </form>
      </div>

      {failedCount > 0 ? (
        <div className="mb-4">
          <Notice tone="warning">
            {failedCount} enquiries on this page have a failed owner email. Use Retry failed emails.
          </Notice>
        </div>
      ) : null}

      <QueryState isLoading={list.isPending} error={list.error} onRetry={() => list.refetch()}>
        {rows.length === 0 ? (
          <EmptyState>No enquiries match.</EmptyState>
        ) : (
          <TableWrap label="Enquiries">
            <table className="w-full min-w-[44rem] border-collapse">
              <caption className="sr-only">Enquiries, newest first</caption>
              <thead>
                <tr>
                  <th scope="col" className={th}>
                    Name
                  </th>
                  <th scope="col" className={th}>
                    Email
                  </th>
                  <th scope="col" className={th}>
                    Category
                  </th>
                  <th scope="col" className={th}>
                    Received
                  </th>
                  <th scope="col" className={th}>
                    Status
                  </th>
                  <th scope="col" className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row" className={`${td} text-left font-semibold`}>
                      {r.name}
                      {r.emailFailed ? (
                        <span className="ml-2 align-middle">
                          <Badge tone="alert">Email failed</Badge>
                        </span>
                      ) : null}
                    </th>
                    <td className={td}>{r.email}</td>
                    <td className={td}>{r.categoryName ?? "-"}</td>
                    <td className={`${td} whitespace-nowrap`}>{formatDateTime(r.createdAt)}</td>
                    <td className={td}>
                      <StatusBadge status={r.status} />
                    </td>
                    <td className={td}>
                      <Button
                        onClick={() => setSelectedId(r.id)}
                        aria-label={`Open enquiry from ${r.name}`}
                      >
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
        {list.data ? (
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={list.data.meta.total}
            onPage={setPage}
          />
        ) : null}
      </QueryState>

      <EnquiryDrawer
        enquiry={selected}
        onClose={() => setSelectedId(null)}
        onStatus={changeStatus}
        busy={setEnquiryStatus.isPending}
      />
      <DeleteByEmailDialog open={erasing} onClose={() => setErasing(false)} />
    </>
  );
}
