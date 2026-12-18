import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False in the server HTML and until React has hydrated, true afterwards. Forms use it to keep their submit button
 * disabled until their JavaScript handler is attached: otherwise a quick tap on a slow phone submits the form the
 * browser's own way, without validation and to the wrong place.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
