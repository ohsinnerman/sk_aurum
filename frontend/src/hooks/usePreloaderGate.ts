"use client";

import { useEffect, useState } from "react";
import { useUiStore } from "@/stores/ui";

/** Longest we wait for the preloader before revealing anyway (never leave content hidden). */
const LOAD_TIMEOUT_MS = 4000;

/**
 * `trigger="scroll"` is always ready. `trigger="load"` becomes ready once the preloader has finished (or been
 * skipped, or the safety timeout passed).
 */
export function usePreloaderGate(trigger: "load" | "scroll"): boolean {
  const preloaderDone = useUiStore((s) => s.preloaderDone);
  const [forced, setForced] = useState(false);

  useEffect(() => {
    if (trigger !== "load" || preloaderDone) return;
    const id = window.setTimeout(() => setForced(true), LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, [trigger, preloaderDone]);

  return trigger === "scroll" || preloaderDone || forced;
}
