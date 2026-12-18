"use client";

import { useEffect } from "react";
import { GoldButton } from "@/components/ui/GoldButton";
import { siteConfig } from "@/lib/config/site.config";
import { reloadOnceForStaleDeploy } from "@/lib/stale-deploy";

export default function ErrorPage({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // A page left open across a deploy asks for files of the old version: reload once to get the new one.
    if (reloadOnceForStaleDeploy(error)) return;
    console.error(error);
  }, [error]);

  return (
    <main
      id="main"
      className="flex min-h-svh flex-col items-center justify-center px-6 text-center"
    >
      <p className="eyebrow mb-6">Something went wrong</p>
      <h1 className="font-display text-display-xl text-ink-900">We could not load this page</h1>
      <p className="mt-6 max-w-prose text-body-lg text-ink-500">
        Please try again. If the problem continues, call us on {siteConfig.phone}.
      </p>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
        {/* A full reload, not reset(): it also recovers when the page's code itself failed to load. */}
        <GoldButton onClick={() => window.location.reload()}>Try again</GoldButton>
        <GoldButton href="/" variant="ghost">
          Go to the home page
        </GoldButton>
      </div>
    </main>
  );
}
