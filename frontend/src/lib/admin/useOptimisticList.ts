"use client";

import { useCallback, useState } from "react";

/**
 * A server list that can be shown in a locally reordered state until the server data changes
 * (a refetch replaces `source`, which drops the local order automatically).
 */
export function useOptimisticList<T>(source: T[] | undefined) {
  const [state, setState] = useState<{ base: T[] | undefined; rows: T[] } | null>(null);
  const rows = state && state.base === source ? state.rows : (source ?? []);
  const set = useCallback(
    (next: T[] | null) => setState(next ? { base: source, rows: next } : null),
    [source],
  );
  return [rows, set] as const;
}
