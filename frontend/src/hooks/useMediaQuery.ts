"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Subscribe to a media query. SSR-safe: returns `serverDefault` on the server and during hydration,
 * then the live value. Updates when the query result changes.
 */
export function useMediaQuery(query: string, serverDefault = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => {};
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );
  const getSnapshot = () =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia(query).matches
      : serverDefault;
  return useSyncExternalStore(subscribe, getSnapshot, () => serverDefault);
}
