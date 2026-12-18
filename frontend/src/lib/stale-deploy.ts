/**
 * After a deploy, a page that was already open (or cached) can ask for JavaScript files of the previous version, which
 * no longer exist. Browsers word that failure differently; all of them mean "reload to get the new version".
 */
const STALE_PATTERNS = [
  /loading (css )?chunk [\w/.-]+ failed/i, // webpack / Turbopack ChunkLoadError
  /failed to fetch dynamically imported module/i, // Chrome
  /importing a module script failed/i, // Safari
  /error loading dynamically imported module/i, // Firefox
  /failed to load chunk/i, // Turbopack
];

export function isStaleDeployError(
  error: { name?: string; message?: string } | null | undefined,
): boolean {
  if (!error) return false;
  if (error.name === "ChunkLoadError") return true;
  return STALE_PATTERNS.some((p) => p.test(error.message ?? ""));
}

const KEY = "skaurum:stale-reload-at";
/** One automatic reload per 30 seconds at most, so a real outage cannot cause a reload loop. */
const WINDOW_MS = 30_000;

/** Reloads the page once for a stale-deploy error. Returns true when a reload was started. */
export function reloadOnceForStaleDeploy(
  error: { name?: string; message?: string },
  win: Pick<Window, "location" | "sessionStorage"> = window,
  now: () => number = Date.now,
): boolean {
  if (!isStaleDeployError(error)) return false;
  try {
    const last = Number(win.sessionStorage.getItem(KEY) ?? 0);
    if (now() - last < WINDOW_MS) return false;
    win.sessionStorage.setItem(KEY, String(now()));
  } catch {
    // Storage blocked: without a way to remember the reload we cannot rule out a loop, so leave it to the visitor.
    return false;
  }
  win.location.reload();
  return true;
}
