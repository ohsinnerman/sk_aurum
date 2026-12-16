import type { Metadata } from "next";
import { ContentView } from "@/components/admin/ContentView";

export const metadata: Metadata = { title: "Content" };

export default function Page() {
  return <ContentView />;
}
