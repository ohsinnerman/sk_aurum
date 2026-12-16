/**
 * Workers cannot reuse a socket opened while serving one request in another request ("Cannot perform I/O on behalf
 * of a different request"). The app is built once per isolate, so it gets a stand-in client that forwards every
 * call to the Prisma client of the request currently running (AsyncLocalStorage).
 */
import { AsyncLocalStorage } from "node:async_hooks";

export interface Disconnectable {
  $disconnect(): Promise<void>;
}

export function createRequestScope<C extends Disconnectable>(create: () => C) {
  const storage = new AsyncLocalStorage<C>();

  const client = new Proxy({} as C, {
    get(_target, prop) {
      const current = storage.getStore();
      if (!current)
        throw new Error("No database client for this request (call it inside scope.run)");
      const value: unknown = Reflect.get(current, prop, current);
      return typeof value === "function"
        ? (value as (...a: unknown[]) => unknown).bind(current)
        : value;
    },
  });

  /** Runs `fn` with a fresh client; `defer` receives the disconnect so it can outlive the response (waitUntil). */
  async function run<T>(fn: () => Promise<T>, defer: (p: Promise<unknown>) => void): Promise<T> {
    const c = create();
    try {
      return await storage.run(c, fn);
    } finally {
      defer(c.$disconnect().catch(() => undefined));
    }
  }

  return { client, run };
}
