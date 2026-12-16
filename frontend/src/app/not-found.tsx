import Link from "next/link";
import { GoldButton } from "@/components/ui/GoldButton";

export default function NotFound() {
  return (
    <main
      id="main"
      className="flex min-h-svh flex-col items-center justify-center px-6 text-center"
    >
      <p className="eyebrow mb-6">Error 404</p>
      <h1 className="font-display text-display-xl text-paper-50">This page could not be found</h1>
      <p className="mt-6 max-w-prose text-body-lg text-paper-100">
        The link may be out of date, or the page may have moved.
      </p>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
        <GoldButton href="/">Go to the home page</GoldButton>
        <Link
          href="/products"
          className="link-underline inline-flex min-h-11 items-center text-paper-100"
        >
          Browse our products
        </Link>
      </div>
    </main>
  );
}
