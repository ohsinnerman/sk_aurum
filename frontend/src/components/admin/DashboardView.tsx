"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiList } from "@/lib/admin/api";
import { formatDateTime } from "@/lib/admin/format";
import { keys, usePublishedAt } from "@/lib/admin/hooks";
import type { AdminEnquiry } from "@/lib/admin/types";
import { LEGAL_REVIEW_NOTE } from "@/lib/admin/content-meta";
import { StatusBadge } from "./EnquiryParts";
import { useUser } from "./user-context";
import { Card, EmptyState, Notice, PageHeader, QueryState } from "./ui";

const QUICK_LINKS = [
  { href: "/admin/content", label: "Edit website text" },
  { href: "/admin/media", label: "Upload photographs" },
  { href: "/admin/categories", label: "Manage categories" },
  { href: "/admin/enquiries", label: "Read enquiries" },
];

export function DashboardView() {
  const user = useUser();
  const published = usePublishedAt();
  const newCount = useQuery({
    queryKey: [...keys.enquiries, "dashboard-new"],
    queryFn: () => apiList<AdminEnquiry>("/admin/enquiries", { status: "NEW", pageSize: 1 }),
  });
  const recent = useQuery({
    queryKey: [...keys.enquiries, "dashboard-recent"],
    queryFn: () => apiList<AdminEnquiry>("/admin/enquiries", { pageSize: 5 }),
  });

  return (
    <>
      <PageHeader title="Dashboard" description={`Signed in as ${user.email}.`} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Card aria-labelledby="dash-new">
          <h2
            id="dash-new"
            className="font-sans! text-xs font-semibold tracking-wider text-ink-500 uppercase"
          >
            New enquiries
          </h2>
          <p className="mt-2 font-display text-5xl text-ink-900 tabular">
            {newCount.isPending ? "..." : newCount.error ? "?" : newCount.data?.meta.total}
          </p>
          <Link
            href="/admin/enquiries"
            className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-gold-700 underline underline-offset-4"
          >
            Open enquiries
          </Link>
        </Card>
        <Card aria-labelledby="dash-pub">
          <h2
            id="dash-pub"
            className="font-sans! text-xs font-semibold tracking-wider text-ink-500 uppercase"
          >
            Last published
          </h2>
          <p className="mt-2 font-display text-3xl text-ink-900">
            {published.isPending ? "..." : formatDateTime(published.data)}
          </p>
          <p className="mt-3 text-sm text-ink-500">
            Changes appear on the website after you press Publish.
          </p>
        </Card>
      </div>

      <div className="mt-6">
        <Notice tone="warning" title="Privacy policy is a draft">
          <p>{LEGAL_REVIEW_NOTE}</p>
          <Link
            href="/admin/content?key=privacy.body"
            className="mt-2 inline-flex min-h-11 items-center font-semibold text-gold-700 underline underline-offset-4"
          >
            Open the privacy policy
          </Link>
        </Notice>
      </div>

      <section aria-labelledby="dash-links" className="mt-10">
        <h2 id="dash-links" className="font-display text-2xl text-ink-900">
          Quick links
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="flex min-h-11 items-center rounded-sm border border-hairline-strong bg-paper-50 px-4 py-3 text-sm font-semibold text-ink-900 transition-colors duration-fast hover:border-gold-500 hover:bg-paper-100"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="dash-recent" className="mt-10">
        <h2 id="dash-recent" className="font-display text-2xl text-ink-900">
          Recent enquiries
        </h2>
        <div className="mt-4">
          <QueryState
            isLoading={recent.isPending}
            error={recent.error}
            onRetry={() => recent.refetch()}
          >
            {recent.data && recent.data.items.length > 0 ? (
              <ul className="divide-y divide-hairline rounded-sm border border-paper-200 bg-paper-50">
                {recent.data.items.map((e) => (
                  <li
                    key={e.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink-900">{e.name}</p>
                      <p className="truncate text-sm text-ink-500">{e.email}</p>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-ink-500">
                      <StatusBadge status={e.status} />
                      <time dateTime={e.createdAt}>{formatDateTime(e.createdAt)}</time>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState>No enquiries yet.</EmptyState>
            )}
          </QueryState>
        </div>
      </section>
    </>
  );
}
