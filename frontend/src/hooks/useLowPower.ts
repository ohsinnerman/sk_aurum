"use client";

import { useSyncExternalStore } from "react";

interface NavigatorWithConnection extends Navigator {
  connection?: { saveData?: boolean };
}

/** Pure check, exported for tests and non-React callers. */
export function isLowPower(
  nav: NavigatorWithConnection | undefined = typeof navigator === "undefined"
    ? undefined
    : navigator,
): boolean {
  if (!nav) return false;
  const cores = nav.hardwareConcurrency;
  const lowCores = typeof cores === "number" && cores > 0 && cores <= 4;
  return lowCores || nav.connection?.saveData === true;
}

const subscribe = () => () => {};

/** True on low-power devices (4 or fewer cores, or Save-Data). False on the server. */
export function useLowPower(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => isLowPower(),
    () => false,
  );
}
