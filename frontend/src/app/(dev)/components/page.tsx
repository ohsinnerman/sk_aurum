import { notFound } from "next/navigation";
import { ComponentsDemo } from "./ComponentsDemo";

export const dynamic = "force-dynamic";

/** Documented component demo (brief 6.4). Hidden in production unless NEXT_PUBLIC_ENABLE_DEMO=true. */
export default function ComponentsPage() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_ENABLE_DEMO !== "true") {
    notFound();
  }
  return <ComponentsDemo />;
}
