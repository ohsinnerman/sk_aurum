import { waitUntil } from "@vercel/functions";

/** True when running as a Vercel Function (Vercel sets VERCEL=1 in builds and at runtime). */
export function isVercel(source: Record<string, string | undefined> = process.env): boolean {
  return Boolean(source.VERCEL);
}

/**
 * Keeps slow work (mail delivery) alive after the response is sent. On Vercel a function may be
 * frozen once it has responded, so the promise is handed to `waitUntil`. Elsewhere the process keeps
 * running anyway, so this does nothing. Never throws and never rejects.
 */
export function keepAlive(
  work: Promise<unknown>,
  deps: { vercel?: boolean; waitUntilFn?: (p: Promise<unknown>) => void } = {},
): void {
  if (!(deps.vercel ?? isVercel())) return;
  try {
    (deps.waitUntilFn ?? waitUntil)(work.catch(() => undefined));
  } catch {
    // waitUntil unavailable (no request context): fall back to best effort.
  }
}
