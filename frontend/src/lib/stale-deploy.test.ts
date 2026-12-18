import { describe, expect, it, vi } from "vitest";
import { isStaleDeployError, reloadOnceForStaleDeploy } from "./stale-deploy";

describe("isStaleDeployError", () => {
  it("recognises missing-chunk errors from every browser", () => {
    for (const e of [
      { name: "ChunkLoadError", message: "x" },
      { message: "Loading chunk 123 failed." },
      { message: "Loading CSS chunk app/layout failed" },
      {
        message: "Failed to fetch dynamically imported module: https://x/_next/static/chunks/a.js",
      },
      { message: "Importing a module script failed." },
      { message: "error loading dynamically imported module" },
      { message: "Failed to load chunk /_next/static/chunks/0a7qld.js" },
    ]) {
      expect(isStaleDeployError(e), e.message).toBe(true);
    }
  });

  it("ignores ordinary errors", () => {
    expect(isStaleDeployError({ name: "TypeError", message: "x is undefined" })).toBe(false);
    expect(isStaleDeployError(null)).toBe(false);
  });
});

function fakeWindow() {
  const store = new Map<string, string>();
  return {
    location: { reload: vi.fn() } as unknown as Location,
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    } as unknown as Storage,
  };
}

describe("reloadOnceForStaleDeploy", () => {
  const stale = { name: "ChunkLoadError", message: "Loading chunk 1 failed." };

  it("reloads once, then not again within 30 seconds, then again later", () => {
    const win = fakeWindow();
    let t = 1_000_000;
    expect(reloadOnceForStaleDeploy(stale, win, () => t)).toBe(true);
    t += 5_000;
    expect(reloadOnceForStaleDeploy(stale, win, () => t)).toBe(false);
    t += 30_000;
    expect(reloadOnceForStaleDeploy(stale, win, () => t)).toBe(true);
    expect(win.location.reload).toHaveBeenCalledTimes(2);
  });

  it("never reloads for ordinary errors", () => {
    const win = fakeWindow();
    expect(reloadOnceForStaleDeploy(new TypeError("boom"), win)).toBe(false);
    expect(win.location.reload).not.toHaveBeenCalled();
  });
});
