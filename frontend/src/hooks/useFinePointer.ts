"use client";

import { useMediaQuery } from "./useMediaQuery";

export const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

/** True on devices with a hovering, precise pointer. Gate cursor, magnet, tilt and spotlight on this. */
export function useFinePointer(): boolean {
  return useMediaQuery(FINE_POINTER_QUERY, false);
}
