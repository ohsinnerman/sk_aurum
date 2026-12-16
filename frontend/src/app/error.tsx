"use client";

import { useEffect } from "react";
import { GoldButton } from "@/components/ui/GoldButton";
import { siteConfig } from "@/lib/config/site.config";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="main"
      className="flex min-h-svh flex-col items-center justify-center px-6 text-center"
    >
      <p className="eyebrow mb-6">Something went wrong</p>
      <h1 className="font-display text-display-xl text-paper-50">We could not load this page</h1>
      <p className="mt-6 max-w-prose text-body-lg text-paper-100">
        Please try again. If the problem continues, call us on {siteConfig.phone}.
      </p>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
        <GoldButton onClick={reset}>Try again</GoldButton>
        <GoldButton href="/" variant="ghost">
          Go to the home page
        </GoldButton>
      </div>
    </main>
  );
}
