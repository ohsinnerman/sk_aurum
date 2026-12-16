import type { Metadata } from "next";
import { ItemsView } from "@/components/admin/ItemsView";

export const metadata: Metadata = { title: "Items" };

export default function Page() {
  return <ItemsView />;
}
