import type { FieldErrors, FieldValues, Resolver } from "react-hook-form";
import type { ZodType } from "zod";

/**
 * A minimal zod resolver. We normalise first (empty optional strings become `undefined`) so the shared schemas in
 * lib/schemas.ts, which mirror the API contract exactly, can be used unchanged. First issue per field wins.
 */
export function schemaResolver<T extends FieldValues>(
  schema: ZodType,
  normalize: (values: T) => unknown,
): Resolver<T> {
  return async (values) => {
    const result = schema.safeParse(normalize(values));
    if (result.success) return { values, errors: {} };
    const errors: Record<string, { type: string; message: string }> = {};
    for (const issue of result.error.issues) {
      const key = String(issue.path[0] ?? "form");
      if (!(key in errors)) errors[key] = { type: issue.code, message: issue.message };
    }
    return { values: {}, errors: errors as FieldErrors<T> };
  };
}

/** "" and whitespace-only become undefined. */
export const blankToUndefined = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};
