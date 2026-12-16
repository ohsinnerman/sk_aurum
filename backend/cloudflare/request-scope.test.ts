import { describe, expect, it } from "vitest";
import { createRequestScope } from "./request-scope.js";

class Fake {
  static made = 0;
  readonly id = ++Fake.made;
  disconnected = false;
  who() {
    return this.id;
  }
  async $disconnect() {
    this.disconnected = true;
  }
}

describe("createRequestScope", () => {
  it("gives each run its own client and disconnects it afterwards", async () => {
    const made: Fake[] = [];
    const scope = createRequestScope(() => {
      const f = new Fake();
      made.push(f);
      return f;
    });
    const deferred: Promise<unknown>[] = [];
    const defer = (p: Promise<unknown>) => void deferred.push(p);

    const [a, b] = await Promise.all([
      scope.run(async () => {
        await new Promise((r) => setTimeout(r, 5));
        return scope.client.who();
      }, defer),
      scope.run(async () => scope.client.who(), defer),
    ]);
    await Promise.all(deferred);
    expect(a).not.toBe(b);
    expect(made.map((m) => m.disconnected)).toEqual([true, true]);
  });

  it("refuses use outside a run", () => {
    const scope = createRequestScope(() => new Fake());
    expect(() => scope.client.who()).toThrow(/No database client/);
  });
});
