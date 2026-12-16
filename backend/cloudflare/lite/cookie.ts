/** Stand-in for @fastify/cookie (same `cookie` serializer, same last-write-wins map, written in onSend). */
import { parseCookie, stringifySetCookie } from "cookie";

const parse = (header: string) => parseCookie(header);
function serialize(name: string, value: string, options: Record<string, any> = {}) {
  const { encode, ...attrs } = options;
  return stringifySetCookie({ name, value, ...attrs }, { encode });
}
import fp from "fastify-plugin";

const kCookies = Symbol("lite.setCookies");

function setCookie(this: any, name: string, value: string, options: Record<string, any> = {}) {
  const opts: Record<string, any> = { sameSite: "lax", ...options };
  if (opts.expires && Number.isInteger(opts.expires)) opts.expires = new Date(opts.expires);
  if (opts.secure === "auto") opts.secure = this.request.protocol === "https";
  this[kCookies] ??= new Map();
  this[kCookies].set(`${name};${opts.domain};${opts.path || "/"}`, { name, value, opts });
  return this;
}

function clearCookie(this: any, name: string, options: Record<string, any> = {}) {
  return setCookie.call(this, name, "", { path: "/", ...options, expires: new Date(0), maxAge: 0 });
}

export default fp(
  async (app: any) => {
    app.decorate("parseCookie", (header: string) => parse(header));
    app.decorate("serializeCookie", serialize);
    app.decorateRequest("cookies", null);
    app.decorateReply("setCookie", setCookie);
    app.decorateReply("cookie", setCookie);
    app.decorateReply("clearCookie", clearCookie);
    app.addHook("onRequest", async (req: any) => {
      const header = req.raw.headers.cookie as string | undefined;
      req.cookies = header ? parse(header) : {};
    });
    app.addHook("onSend", async (_req: any, reply: any) => {
      const pending: Map<string, { name: string; value: string; opts: any }> | undefined =
        reply[kCookies];
      if (!pending?.size) return;
      for (const c of pending.values())
        reply.header("set-cookie", serialize(c.name, c.value, c.opts));
      pending.clear();
    });
  },
  { name: "@fastify/cookie" },
);
