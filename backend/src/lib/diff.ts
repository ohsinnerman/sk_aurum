export type Diff = Record<string, { from: unknown; to: unknown }>;

/** Shallow diff of the listed keys. Only keys whose JSON value changed are reported. */
export function diffFields<T extends object>(
  before: T,
  after: T,
  keys: ReadonlyArray<keyof T & string>,
): Diff {
  const diff: Diff = {};
  for (const key of keys) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      diff[key] = { from: before[key], to: after[key] };
    }
  }
  return diff;
}
