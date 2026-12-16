import type { EnquiryStatus } from "@/lib/admin/types";
import { Badge } from "./ui";

export const STATUS_LABEL: Record<EnquiryStatus, string> = {
  NEW: "New",
  READ: "Read",
  REPLIED: "Replied",
  ARCHIVED: "Archived",
};

export function StatusBadge({ status }: { status: EnquiryStatus }) {
  return <Badge tone={status === "NEW" ? "gold" : "neutral"}>{STATUS_LABEL[status]}</Badge>;
}
