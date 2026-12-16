/** Test helper: controllable window.matchMedia mock. */
type Listener = (e: MediaQueryListEvent) => void;

/**
 * Install a controllable matchMedia mock. `matches` maps a query substring to its result.
 * Returns `set(query, value)` to flip a query live and notify listeners.
 */
export function mockMatchMedia(initial: Record<string, boolean> = {}) {
  const state = new Map(Object.entries(initial));
  const listeners = new Map<string, Set<Listener>>();
  const resolve = (q: string) => {
    for (const [key, value] of state) if (q.includes(key)) return value;
    return false;
  };
  window.matchMedia = ((query: string) => {
    const set = listeners.get(query) ?? new Set<Listener>();
    listeners.set(query, set);
    return {
      get matches() {
        return resolve(query);
      },
      media: query,
      onchange: null,
      addEventListener: (_: string, l: Listener) => set.add(l),
      removeEventListener: (_: string, l: Listener) => set.delete(l),
      addListener: (l: Listener) => set.add(l),
      removeListener: (l: Listener) => set.delete(l),
      dispatchEvent: () => false,
    } as unknown as MediaQueryList;
  }) as typeof window.matchMedia;
  return {
    set(key: string, value: boolean) {
      state.set(key, value);
      for (const [query, set] of listeners) {
        if (query.includes(key)) {
          set.forEach((l) => l({ matches: value, media: query } as MediaQueryListEvent));
        }
      }
    },
  };
}
