"use client";

import type { ReactNode } from "react";
import { useUser } from "./user-context";
import { Notice, PageHeader } from "./ui";

/** Shows the page only to the OWNER. The API enforces this too (403), this is the friendly version. */
export function OwnerOnly({ title, children }: { title: string; children: ReactNode }) {
  const user = useUser();
  if (user.role !== "OWNER") {
    return (
      <>
        <PageHeader title={title} />
        <Notice tone="warning" title="Owner only">
          Only the site owner can open this page.
        </Notice>
      </>
    );
  }
  return <>{children}</>;
}
