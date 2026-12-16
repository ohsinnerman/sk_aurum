"use client";

import { useState } from "react";
import { formatDateTime } from "@/lib/admin/format";
import { useAudit } from "@/lib/admin/hooks";
import { OwnerOnly } from "./OwnerOnly";
import { EmptyState, PageHeader, Pagination, QueryState, TableWrap, td, th } from "./ui";

export function AuditView() {
  const [page, setPage] = useState(1);
  const audit = useAudit(page);
  const rows = audit.data?.items ?? [];
  return (
    <OwnerOnly title="Audit">
      <PageHeader title="Audit log" description="Who changed what, newest first." />
      <QueryState isLoading={audit.isPending} error={audit.error} onRetry={() => audit.refetch()}>
        {rows.length === 0 ? (
          <EmptyState>Nothing recorded yet.</EmptyState>
        ) : (
          <TableWrap label="Audit log">
            <table className="w-full min-w-[44rem] border-collapse">
              <caption className="sr-only">Audit log, newest first</caption>
              <thead>
                <tr>
                  <th scope="col" className={th}>
                    When
                  </th>
                  <th scope="col" className={th}>
                    Who
                  </th>
                  <th scope="col" className={th}>
                    Action
                  </th>
                  <th scope="col" className={th}>
                    What
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className={`${td} whitespace-nowrap`}>{formatDateTime(r.createdAt)}</td>
                    <td className={td}>{r.actorEmail ?? "System"}</td>
                    <td className={`${td} font-mono text-xs`}>{r.action}</td>
                    <td className={td}>
                      {r.entity}
                      {r.entityId ? <span className="text-ink-500"> {r.entityId}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        )}
        {audit.data ? (
          <Pagination page={page} pageSize={25} total={audit.data.meta.total} onPage={setPage} />
        ) : null}
      </QueryState>
    </OwnerOnly>
  );
}
