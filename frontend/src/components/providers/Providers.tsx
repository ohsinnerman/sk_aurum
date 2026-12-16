"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { SmoothScrollProvider } from "@/components/motion/SmoothScrollProvider";
import { ToastProvider } from "@/components/ui/Toast";

/** Client providers: TanStack Query, toasts, smooth scroll. */
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false, retry: 1 } },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <SmoothScrollProvider>{children}</SmoothScrollProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}
