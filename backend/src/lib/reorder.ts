import { validationError } from "./errors.js";

/** The submitted ids must be exactly the existing ids (no extras, no duplicates, none missing). */
export function assertSameIds(submitted: string[], existing: string[]): void {
  const unique = new Set(submitted);
  const same =
    unique.size === submitted.length &&
    submitted.length === existing.length &&
    existing.every((id) => unique.has(id));
  if (!same) {
    throw validationError("ids must list every existing entry exactly once", [
      { field: "ids", message: "ids must list every existing entry exactly once" },
    ]);
  }
}
