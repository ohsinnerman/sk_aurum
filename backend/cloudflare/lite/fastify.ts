/**
 * fastify-lite: the subset of the Fastify 5 API this API uses, without code generation.
 *
 * Cloudflare Workers forbid `new Function`/`eval`, and Fastify's router (find-my-way) compiles route matchers with
 * them. The Worker build aliases `fastify` to this module, so the application code (routes, plugins, hooks) is the
 * same code that runs on Node. The whole backend test suite also runs against this module
 * (`pnpm --filter backend test:lite`), which is what keeps the two in step.
 *
 * Implemented: plugins with encapsulation and prefixes (fastify-plugin's skip-override), decorators, hooks
 * (onRequest, preValidation, preHandler, onSend, onResponse, onRoute, onReady, onClose), routes with params and
 * wildcards, automatic HEAD for GET, JSON/text body parsing with Fastify's error codes, custom content-type
 * parsers, validator/serializer compilers (fastify-type-provider-zod), error and not-found handlers, trustProxy,
 * request ids, a small structured logger, `inject()` (light-my-request shaped) and a `fetch()` entry for Workers.
 */
import { Buffer } from "node:buffer";

type AnyFn = (...args: any[]) => any;

const HOOK_NAMES = [
  "onRequest",
  "preParsing",
  "preValidation",
  "preHandler",
  "preSerialization",
  "onSend",
  "onResponse",
  "onError",
  "onTimeout",
  "onRequestAbort",
  "onReady",
  "onClose",
  "onRoute",
  "onRegister",
  "onListen",
] as const;
type HookName = (typeof HOOK_NAMES)[number];
type Hooks = Record<HookName, AnyFn[]>;

const kSkipOverride = Symbol.for("skip-override");
const STATUS_TEXT: Record<number, string> = {
  200: "OK",
  201: "Created",
  204: "No Content",
  304: "Not Modified",
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  413: "Payload Too Large",
  415: "Unsupported Media Type",
  429: "Too Many Requests",
  500: "Internal Server Error",
  503: "Service Unavailable",
};

// ------------------------------------------------------------------------------------------------ errors

function fstError(
  code: string,
  statusCode: number,
  message: string,
): Error & Record<string, unknown> {
  const err = new Error(message) as Error & Record<string, unknown>;
  err.name = "FastifyError";
  err.code = code;
  err.statusCode = statusCode;
  return err;
}

function defaultSchemaErrorFormatter(errors: any[], dataVar: string): Error {
  return new Error(
    errors
      .map((e) => `${dataVar}${(e.instancePath as string) || ""} ${e.message as string}`)
      .join(", "),
  );
}

// ------------------------------------------------------------------------------------------------ logger

const LEVELS: Record<string, number> = {
  trace: 10,
  debug: 20,
  info: 30,
  warn: 40,
  error: 50,
  fatal: 60,
  silent: Infinity,
};

/**
 * Keys censored anywhere in a log object. Built from pino `redact.paths` by their last segment, so it is stricter
 * than pino (a redacted key is redacted at every depth, not only at the listed path).
 */
type Redact = ReadonlySet<string>;

function redactKeys(paths: unknown): Redact {
  if (!Array.isArray(paths)) return new Set();
  return new Set(
    paths.map((p) => {
      const last = String(p).split(/[.[]/).pop() ?? "";
      return last.replace(/^["']|["']\]?$|\]$/g, "").toLowerCase();
    }),
  );
}

function serializeLogValue(value: unknown, redact: Redact, depth = 0): unknown {
  if (value instanceof Error) {
    return { type: value.name, message: value.message, stack: value.stack };
  }
  if (!value || typeof value !== "object" || depth > 6) return value;
  if (Array.isArray(value)) return value.map((v) => serializeLogValue(v, redact, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = redact.has(k.toLowerCase()) ? "[REDACTED]" : serializeLogValue(v, redact, depth + 1);
  }
  return out;
}

export interface LiteLogger {
  level: string;
  trace: AnyFn;
  debug: AnyFn;
  info: AnyFn;
  warn: AnyFn;
  error: AnyFn;
  fatal: AnyFn;
  child: (bindings: Record<string, unknown>) => LiteLogger;
}

/** One JSON line per call, like pino. Only fields the app passes are written (never request headers). */
export function createLogger(
  level = "info",
  bindings: Record<string, unknown> = {},
  redact: Redact = new Set(),
): LiteLogger {
  const min = LEVELS[level] ?? LEVELS.info;
  const write = (lvl: string) => {
    return (objOrMsg?: unknown, msg?: string) => {
      if ((LEVELS[lvl] ?? 0) < min) return;
      const fields: Record<string, unknown> = {};
      let message = msg;
      if (typeof objOrMsg === "string") message = objOrMsg;
      else if (objOrMsg instanceof Error) fields.err = serializeLogValue(objOrMsg, redact);
      else if (objOrMsg && typeof objOrMsg === "object") {
        for (const [k, v] of Object.entries(objOrMsg)) {
          fields[k] = redact.has(k.toLowerCase()) ? "[REDACTED]" : serializeLogValue(v, redact);
        }
      }
      const line = JSON.stringify({
        level: lvl,
        time: Date.now(),
        ...bindings,
        ...fields,
        msg: message,
      });
      if ((LEVELS[lvl] ?? 0) >= LEVELS.error) console.error(line);
      else console.log(line);
    };
  };
  return {
    level,
    trace: write("trace"),
    debug: write("debug"),
    info: write("info"),
    warn: write("warn"),
    error: write("error"),
    fatal: write("fatal"),
    child: (b) => createLogger(level, { ...bindings, ...b }, redact),
  };
}

// ------------------------------------------------------------------------------------------------ proxy / ip

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    const v = Number(p);
    if (!/^\d{1,3}$/.test(p) || v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

function cidrMatch(ip: string, rule: string): boolean {
  const [range, bitsText] = rule.split("/");
  if (bitsText === undefined) return ip === rule;
  const a = ipv4ToInt(ip);
  const b = ipv4ToInt(range ?? "");
  const bits = Number(bitsText);
  if (a === null || b === null || !(bits >= 0 && bits <= 32)) return false;
  if (bits === 0) return true;
  const mask = bits === 32 ? 0xffffffff : (~0 << (32 - bits)) >>> 0;
  return (a & mask) >>> 0 === (b & mask) >>> 0;
}

type TrustFn = (address: string, hop: number) => boolean;

function compileTrust(value: unknown): TrustFn {
  if (typeof value === "function") return value as TrustFn;
  if (value === true) return () => true;
  if (typeof value === "number") {
    const max = value;
    return (_a, hop) => hop < max;
  }
  if (typeof value === "string") value = value.split(",").map((s) => s.trim());
  if (Array.isArray(value)) {
    const rules = value.map(String);
    return (address) => rules.some((r) => cidrMatch(address, r));
  }
  return () => false;
}

/** proxy-addr: walk from the socket peer through X-Forwarded-For (right to left) until an untrusted hop. */
function clientIp(socketAddr: string, xff: string | undefined, trust: TrustFn): string {
  const addrs = [socketAddr];
  if (xff) {
    const list = xff
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (let i = list.length - 1; i >= 0; i--) addrs.push(list[i]);
  }
  for (let i = 0; i < addrs.length - 1; i++) {
    if (!trust(addrs[i], i)) return addrs[i];
  }
  return addrs[addrs.length - 1];
}

// ------------------------------------------------------------------------------------------------ routing

interface Route {
  method: string;
  url: string;
  segments: string[];
  handler: AnyFn;
  instance: LiteInstance;
  options: Record<string, any>;
  hooks: Partial<Record<HookName, AnyFn[]>>;
  validators: { params?: AnyFn; body?: AnyFn; querystring?: AnyFn; headers?: AnyFn };
  serializers: Map<string, AnyFn | null>;
}

const MAX_PARAM_LENGTH = 100;

function splitPath(path: string): string[] {
  return path.split("/").slice(1);
}

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/** Returns params when `route` matches `parts`, else null. Static segments beat params, params beat wildcards. */
function matchRoute(
  route: Route,
  parts: string[],
): { params: Record<string, string>; score: number } | null {
  const params: Record<string, string> = {};
  let score = 0;
  const segs = route.segments;
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (seg === "*") {
      params["*"] = parts.slice(i).join("/");
      return { params, score };
    }
    const part = parts[i];
    if (part === undefined) return null;
    if (seg.startsWith(":")) {
      if (part === "" || part.length > MAX_PARAM_LENGTH) return null;
      const decoded = safeDecode(part);
      if (decoded === null) return null;
      params[seg.slice(1)] = decoded;
      score += 1;
    } else {
      if (seg !== part) return null;
      score += 2;
    }
  }
  return parts.length === segs.length ? { params, score: score + 1 } : null;
}

// ------------------------------------------------------------------------------------------------ request / reply

export interface RawRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: Buffer;
  remoteAddress: string;
}

export interface RawResponse {
  statusCode: number;
  headers: Record<string, string | string[]>;
  body: Buffer;
}

class LiteRequest {
  [key: string]: any;
  constructor(
    public raw: RawRequest,
    public id: string,
    public server: LiteInstance,
    public log: LiteLogger,
  ) {}
  get method(): string {
    return this.raw.method;
  }
  get url(): string {
    return this.raw.url;
  }
  get headers(): Record<string, string> {
    return this.additionalHeaders
      ? { ...this.raw.headers, ...this.additionalHeaders }
      : this.raw.headers;
  }
  set headers(value: Record<string, string>) {
    this.additionalHeaders = value;
  }
  get hostname(): string {
    return (this.raw.headers.host ?? "localhost").split(":")[0];
  }
  get protocol(): string {
    return this.raw.headers["x-forwarded-proto"] === "https" ? "https" : "http";
  }
}

type Payload = string | Buffer | undefined;

class LiteReply {
  [key: string]: any;
  statusCode = 200;
  sent = false;
  private headerMap: Record<string, string | string[]> = {};
  payload: Payload = undefined;
  constructor(
    public request: LiteRequest,
    public server: LiteInstance,
    private route: Route | null,
  ) {}

  code(status: number): this {
    this.statusCode = status;
    return this;
  }
  status(status: number): this {
    return this.code(status);
  }
  header(name: string, value: unknown): this {
    const key = name.toLowerCase();
    const v = Array.isArray(value) ? value.map(String) : String(value);
    if (key === "set-cookie") {
      const prev = this.headerMap[key];
      const add = Array.isArray(v) ? v : [v];
      this.headerMap[key] =
        prev === undefined ? (add.length === 1 ? add[0] : add) : [...[prev].flat(), ...add];
    } else {
      this.headerMap[key] = v;
    }
    return this;
  }
  headers(values: Record<string, unknown>): this {
    for (const [k, v] of Object.entries(values)) this.header(k, v);
    return this;
  }
  getHeader(name: string): string | string[] | undefined {
    return this.headerMap[name.toLowerCase()];
  }
  getHeaders(): Record<string, string | string[]> {
    return { ...this.headerMap };
  }
  hasHeader(name: string): boolean {
    return name.toLowerCase() in this.headerMap;
  }
  removeHeader(name: string): this {
    delete this.headerMap[name.toLowerCase()];
    return this;
  }
  type(contentType: string): this {
    return this.header("content-type", contentType);
  }
  /** Hands the request to the not-found handler (used by the CORS preflight route for disallowed origins). */
  async callNotFound(): Promise<this> {
    const handler = (this.server as Instance).findNotFoundHandler();
    if (handler) await callHook(handler, this.server, [this.request, this]);
    else this.code(404).send({ message: "Not Found", error: "Not Found", statusCode: 404 });
    return this;
  }
  /** Serializes now (like Fastify); the pipeline runs onSend and writes the response afterwards. */
  send(payload?: unknown): this {
    if (this.sent) {
      this.request.log.warn({ reqId: this.request.id }, "reply already sent");
      return this;
    }
    this.payload = this.serialize(payload);
    this.sent = true;
    return this;
  }
  private serialize(payload: unknown): Payload {
    if (payload === undefined) return undefined;
    if (Buffer.isBuffer(payload) || payload instanceof Uint8Array) {
      if (!this.hasHeader("content-type")) this.header("content-type", "application/octet-stream");
      return Buffer.from(payload);
    }
    if (typeof payload === "string") {
      if (!this.hasHeader("content-type")) this.header("content-type", "text/plain; charset=utf-8");
      return payload;
    }
    const serializer = this.route ? this.serializerFor(this.route, this.statusCode) : null;
    const text = serializer ? (serializer(payload) as string) : JSON.stringify(payload);
    if (!this.hasHeader("content-type"))
      this.header("content-type", "application/json; charset=utf-8");
    return text;
  }
  private serializerFor(route: Route, status: number): AnyFn | null {
    const key = String(status);
    if (route.serializers.has(key)) return route.serializers.get(key) ?? null;
    const responses = route.options.schema?.response as Record<string, unknown> | undefined;
    const schema = responses?.[key] ?? responses?.[`${key[0]}xx`] ?? responses?.default;
    const compile = route.instance.serializerCompilerFn;
    const fn =
      schema && compile
        ? (compile({ schema, method: route.method, url: route.url, httpStatus: key }) as AnyFn)
        : null;
    route.serializers.set(key, fn);
    return fn;
  }
}

// ------------------------------------------------------------------------------------------------ hooks helpers

async function callHook(fn: AnyFn, thisArg: unknown, args: unknown[]): Promise<unknown> {
  if (fn.constructor?.name !== "AsyncFunction" && fn.length > args.length) {
    return new Promise((resolve, reject) => {
      fn.call(thisArg, ...args, (err?: unknown, value?: unknown) =>
        err ? reject(err) : resolve(value),
      );
    });
  }
  return await fn.call(thisArg, ...args);
}

const toArray = (v: unknown): AnyFn[] =>
  v === undefined ? [] : Array.isArray(v) ? v : [v as AnyFn];

// ------------------------------------------------------------------------------------------------ instance

interface RootState {
  routes: Route[];
  pending: Promise<unknown>;
  ready: Promise<void> | null;
  closed: boolean;
  options: Record<string, any>;
  trust: TrustFn;
  bodyLimit: number;
  genReqId: AnyFn;
  log: LiteLogger;
}

type ContentTypeParser = (req: LiteRequest, body: Buffer) => unknown;

export interface LiteInstance {
  [key: string]: any;
}

const RESERVED = new Set(["prefix", "logLevel"]);

class Instance implements LiteInstance {
  [key: string]: any;
  root!: RootState;
  prefix = "";
  hooks!: Hooks;
  parsers!: Map<string, ContentTypeParser>;
  requestDecorators!: Record<string, unknown>;
  replyDecorators!: Record<string, unknown>;
  errorHandlerFn: AnyFn | null = null;
  notFoundHandlerFn: AnyFn | null = null;
  validatorCompilerFn: AnyFn | null = null;
  serializerCompilerFn: AnyFn | null = null;
  version = "5.12.10";

  get log(): LiteLogger {
    return this.root.log;
  }
  get initialConfig(): Record<string, unknown> {
    return this.root.options;
  }

  withTypeProvider(): this {
    return this;
  }

  // -------- plugins
  register(plugin: any, opts: any = {}): Promise<this> {
    const self = this as any;
    const run = async () => {
      const fn = typeof plugin === "function" ? plugin : plugin?.default;
      if (typeof fn !== "function") throw new Error("plugin must be a function");
      const options = typeof opts === "function" ? opts(self) : (opts ?? {});
      const target = fn[kSkipOverride] ? self : createChild(self, options.prefix ?? "");
      const pluginOpts = Object.fromEntries(
        Object.entries(options).filter(([k]) => !RESERVED.has(k)),
      );
      const own = target as Instance;
      own.childQueue = Promise.resolve();
      await callHook(fn, target, [target, pluginOpts]);
      await own.childQueue;
    };
    const parentQueue: Promise<unknown> = self.childQueue ?? Promise.resolve();
    const p = parentQueue.then(run);
    self.childQueue = p.catch(() => undefined);
    this.root.pending = Promise.all([this.root.pending, p]);
    return p.then(() => this);
  }

  after(): Promise<this> {
    return Promise.resolve(this);
  }

  // -------- decorators
  decorate(name: string, value: unknown): this {
    if (name in this) throw new Error(`The decorator '${name}' has already been added!`);
    (this as any)[name] = value;
    return this;
  }
  hasDecorator(name: string): boolean {
    return name in this;
  }
  decorateRequest(name: string, value: unknown): this {
    this.requestDecorators[name] = value;
    return this;
  }
  hasRequestDecorator(name: string): boolean {
    return name in this.requestDecorators;
  }
  decorateReply(name: string, value: unknown): this {
    this.replyDecorators[name] = value;
    return this;
  }
  hasReplyDecorator(name: string): boolean {
    return name in this.replyDecorators;
  }

  // -------- hooks, handlers, compilers
  addHook(name: HookName, fn: AnyFn): this {
    if (!HOOK_NAMES.includes(name)) throw new Error(`${name} hook not supported!`);
    this.hooks[name].push(fn);
    return this;
  }
  setErrorHandler(fn: AnyFn): this {
    this.errorHandlerFn = fn;
    return this;
  }
  setNotFoundHandler(optsOrFn: any, maybeFn?: AnyFn): this {
    this.notFoundHandlerFn = typeof optsOrFn === "function" ? optsOrFn : (maybeFn ?? null);
    return this;
  }
  setValidatorCompiler(fn: AnyFn): this {
    this.validatorCompilerFn = fn;
    return this;
  }
  setSerializerCompiler(fn: AnyFn): this {
    this.serializerCompilerFn = fn;
    return this;
  }
  addContentTypeParser(type: string | string[], optsOrFn: any, maybeFn?: AnyFn): this {
    const fn = (typeof optsOrFn === "function" ? optsOrFn : maybeFn) as AnyFn;
    for (const t of [type].flat()) {
      this.parsers.set(t.toLowerCase(), (req, body) => callHook(fn, this, [req, body]));
    }
    return this;
  }
  hasContentTypeParser(type: string): boolean {
    return this.parsers.has(type.toLowerCase());
  }

  // -------- routes
  route(options: Record<string, any>): this {
    const methods = [options.method].flat().map((m: string) => m.toUpperCase());
    for (const method of methods) this.addRoute(method, options.url, options, options.handler);
    return this;
  }
  get(url: string, a: any, b?: AnyFn): this {
    return this.shorthand("GET", url, a, b);
  }
  post(url: string, a: any, b?: AnyFn): this {
    return this.shorthand("POST", url, a, b);
  }
  put(url: string, a: any, b?: AnyFn): this {
    return this.shorthand("PUT", url, a, b);
  }
  patch(url: string, a: any, b?: AnyFn): this {
    return this.shorthand("PATCH", url, a, b);
  }
  delete(url: string, a: any, b?: AnyFn): this {
    return this.shorthand("DELETE", url, a, b);
  }
  options(url: string, a: any, b?: AnyFn): this {
    return this.shorthand("OPTIONS", url, a, b);
  }
  head(url: string, a: any, b?: AnyFn): this {
    return this.shorthand("HEAD", url, a, b);
  }
  all(url: string, a: any, b?: AnyFn): this {
    for (const m of ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"])
      this.shorthand(m, url, a, b);
    return this;
  }
  private shorthand(method: string, url: string, a: any, b?: AnyFn): this {
    const [opts, handler]: [Record<string, any>, AnyFn] =
      typeof a === "function" ? [{}, a as AnyFn] : [(a ?? {}) as Record<string, any>, b!];
    this.addRoute(method, url, opts, (opts.handler as AnyFn | undefined) ?? handler);
    return this;
  }
  private addRoute(method: string, url: string, opts: Record<string, any>, handler: AnyFn): void {
    let full = this.prefix + (url === "/" && this.prefix ? "" : url);
    if (!full.startsWith("/")) full = `/${full}`;
    const options: Record<string, any> = {
      ...opts,
      method,
      url: full,
      path: full,
      config: opts.config ?? {},
    };
    for (const hook of this.hooks.onRoute) hook.call(this, options);
    const schema = options.schema as Record<string, unknown> | undefined;
    const compile = this.validatorCompilerFn;
    const validator = (httpPart: string, s: unknown) =>
      s && compile ? (compile({ schema: s, method, url: full, httpPart }) as AnyFn) : undefined;
    this.root.routes.push({
      method,
      url: full,
      segments: splitPath(full),
      handler,
      instance: this,
      options,
      hooks: {
        onRequest: toArray(options.onRequest),
        preValidation: toArray(options.preValidation),
        preHandler: toArray(options.preHandler),
        onSend: toArray(options.onSend),
        onResponse: toArray(options.onResponse),
      },
      validators: {
        params: validator("params", schema?.params),
        body: validator("body", schema?.body),
        querystring: validator("querystring", schema?.querystring),
        headers: validator("headers", schema?.headers),
      },
      serializers: new Map(),
    });
  }

  // -------- lifecycle
  ready(): Promise<this> {
    const root = this.root;
    root.ready ??= (async () => {
      let pending: Promise<unknown>;
      do {
        pending = root.pending;
        await pending;
      } while (pending !== root.pending);
      for (const hook of this.hooks.onReady) await callHook(hook, this, []);
    })();
    return root.ready.then(() => this);
  }
  async close(): Promise<void> {
    if (this.root.closed) return;
    this.root.closed = true;
    await this.ready().catch(() => undefined);
    const seen = new Set<AnyFn>();
    for (const route of [{ instance: this }, ...this.root.routes]) {
      for (const hook of route.instance.hooks.onClose as AnyFn[]) {
        if (seen.has(hook)) continue;
        seen.add(hook);
        await callHook(hook, route.instance, [route.instance]);
      }
    }
  }
  listen(): never {
    throw new Error("fastify-lite does not open sockets: use fetch() or inject()");
  }

  // -------- requests
  async inject(opts: Record<string, any> | string): Promise<InjectResponse> {
    const o = typeof opts === "string" ? { url: opts } : opts;
    const headers: Record<string, string> = {
      "user-agent": "lightMyRequest",
      host: "localhost:80",
    };
    for (const [k, v] of Object.entries((o.headers ?? {}) as Record<string, unknown>)) {
      if (v !== undefined) headers[k.toLowerCase()] = String(v);
    }
    if (o.cookies) {
      const pairs = Object.entries(o.cookies as Record<string, string>).map(
        ([k, v]) => `${k}=${v}`,
      );
      headers.cookie = headers.cookie ? `${headers.cookie}; ${pairs.join("; ")}` : pairs.join("; ");
    }
    let body = Buffer.alloc(0);
    const payload = o.payload ?? o.body;
    if (payload !== undefined) {
      if (Buffer.isBuffer(payload) || payload instanceof Uint8Array) body = Buffer.from(payload);
      else if (typeof payload === "string") body = Buffer.from(payload);
      else {
        body = Buffer.from(JSON.stringify(payload));
        headers["content-type"] ??= "application/json";
      }
      headers["content-length"] = String(body.length);
    }
    let url = (o.url ?? o.path ?? "/") as string;
    if (o.query) {
      const q = new URLSearchParams(o.query as Record<string, string>).toString();
      if (q) url += (url.includes("?") ? "&" : "?") + q;
    }
    const res = await this.handle({
      method: String(o.method ?? "GET").toUpperCase(),
      url,
      headers,
      body,
      remoteAddress: (o.remoteAddress as string | undefined) ?? "127.0.0.1",
    });
    return new InjectResponse(res);
  }

  /** Workers entry: `remoteAddress` is the client IP the Worker verified (CF-Connecting-IP). */
  async fetch(request: Request, remoteAddress = "127.0.0.1"): Promise<Response> {
    const url = new URL(request.url);
    const headers: Record<string, string> = {};
    request.headers.forEach((v, k) => (headers[k] = v));
    const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null;
    const body = hasBody ? Buffer.from(await request.arrayBuffer()) : Buffer.alloc(0);
    if (hasBody && body.length > 0) headers["content-length"] = String(body.length);
    const res = await this.handle({
      method: request.method,
      url: url.pathname + url.search,
      headers,
      body,
      remoteAddress,
    });
    const out = new Headers();
    for (const [k, v] of Object.entries(res.headers)) {
      if (Array.isArray(v)) for (const item of v) out.append(k, item);
      else out.set(k, v);
    }
    const noBody = res.statusCode === 204 || res.statusCode === 304 || request.method === "HEAD";
    return new Response(noBody ? null : res.body, { status: res.statusCode, headers: out });
  }

  async handle(raw: RawRequest): Promise<RawResponse> {
    await this.ready();
    const root = this.root;
    const started = Date.now();
    const id = String(root.genReqId({ headers: raw.headers, method: raw.method, url: raw.url }));
    const [pathPart, queryPart] = splitUrl(raw.url);
    const parts = splitPath(pathPart);

    let route: Route | null = null;
    let params: Record<string, string> = {};
    const lookup = raw.method === "HEAD" ? ["HEAD", "GET"] : [raw.method];
    for (const method of lookup) {
      let best: { route: Route; params: Record<string, string>; score: number } | null = null;
      for (const r of root.routes) {
        if (r.method !== method) continue;
        const m = matchRoute(r, parts);
        if (m && (!best || m.score > best.score))
          best = { route: r, params: m.params, score: m.score };
      }
      if (best) {
        route = best.route;
        params = best.params;
        break;
      }
    }

    const instance: Instance =
      (route?.instance as Instance | undefined) ?? (this.rootInstance as Instance);
    const req = new LiteRequest(raw, id, instance, root.log.child({ reqId: id }));
    for (const [k, v] of Object.entries(instance.allRequestDecorators())) req[k] = v;
    req.params = params;
    req.query = parseQuery(queryPart);
    req.body = undefined;
    req.ip = clientIp(raw.remoteAddress, raw.headers["x-forwarded-for"], root.trust);
    req.routeOptions = { url: route?.url, method: raw.method, config: route?.options.config ?? {} };
    const reply = new LiteReply(req, instance, route);
    for (const [k, v] of Object.entries(instance.allReplyDecorators())) {
      reply[k] = typeof v === "function" ? (v as AnyFn).bind(reply) : v;
    }

    try {
      if (!route) {
        await runHooks(instance.hooks.onRequest, instance, req, reply);
        if (!reply.sent) {
          const nf = instance.findNotFoundHandler();
          if (nf) await callHook(nf, instance, [req, reply]);
          else
            reply.code(404).send({
              message: `Route ${raw.method}:${pathPart} not found`,
              error: "Not Found",
              statusCode: 404,
            });
        }
      } else {
        await this.runRoute(route, instance, req, reply);
      }
    } catch (err) {
      await this.handleError(err, instance, req, reply);
    }

    if (!reply.sent) {
      await this.handleError(
        fstError(
          "FST_ERR_PROMISE_NOT_FULFILLED",
          500,
          "Promise may not be fulfilled with 'undefined'",
        ),
        instance,
        req,
        reply,
      );
    }

    let payload = reply.payload;
    try {
      for (const hook of [...instance.hooks.onSend, ...(route?.hooks.onSend ?? [])]) {
        const next = await callHook(hook, instance, [req, reply, payload]);
        if (next !== undefined) payload = next as Payload;
      }
    } catch (err) {
      req.log.error({ err }, "onSend hook failed");
    }

    const status = reply.statusCode;
    let bodyBuf = payload === undefined ? Buffer.alloc(0) : Buffer.from(payload);
    const headers = reply.getHeaders();
    if (status === 204 || status === 304) {
      bodyBuf = Buffer.alloc(0);
      delete headers["content-type"];
      delete headers["content-length"];
    } else {
      headers["content-length"] = String(bodyBuf.length);
    }
    if (raw.method === "HEAD") bodyBuf = Buffer.alloc(0);

    const responseTime = Date.now() - started;
    req.log.info(
      { method: raw.method, url: pathPart, statusCode: status, responseTime },
      "request completed",
    );
    for (const hook of [...instance.hooks.onResponse, ...(route?.hooks.onResponse ?? [])]) {
      void callHook(hook, instance, [req, reply]).catch(() => undefined);
    }
    return { statusCode: status, headers, body: bodyBuf };
  }

  private async runRoute(
    route: Route,
    instance: Instance,
    req: LiteRequest,
    reply: LiteReply,
  ): Promise<void> {
    await runHooks(
      [...instance.hooks.onRequest, ...(route.hooks.onRequest ?? [])],
      instance,
      req,
      reply,
    );
    if (reply.sent) return;

    req.body = await parseBody(instance, route, req);

    await runHooks(
      [...instance.hooks.preValidation, ...(route.hooks.preValidation ?? [])],
      instance,
      req,
      reply,
    );
    if (reply.sent) return;

    validate(route, req);

    await runHooks(
      [...instance.hooks.preHandler, ...(route.hooks.preHandler ?? [])],
      instance,
      req,
      reply,
    );
    if (reply.sent) return;

    const result = await route.handler.call(instance, req, reply);
    if (!reply.sent && result !== undefined && result !== reply) reply.send(result);
  }

  private async handleError(
    err: unknown,
    instance: Instance,
    req: LiteRequest,
    reply: LiteReply,
  ): Promise<void> {
    if (reply.sent) {
      req.log.error({ err }, "error after the reply was sent");
      return;
    }
    const e = (err instanceof Error ? err : new Error(String(err))) as Error & {
      statusCode?: number;
      status?: number;
    };
    const status = e.statusCode ?? e.status;
    reply.code(typeof status === "number" && status >= 400 ? status : 500);
    const handler = instance.findErrorHandler();
    try {
      if (handler) {
        const result = await callHook(handler, instance, [e, req, reply]);
        if (!reply.sent && result !== undefined) reply.send(result);
        if (reply.sent) return;
      }
    } catch (inner) {
      req.log.error({ err: inner }, "error handler failed");
      reply.sent = false;
    }
    reply.code(reply.statusCode >= 400 ? reply.statusCode : 500);
    reply.sent = false;
    reply.removeHeader("content-type");
    reply.send({
      statusCode: reply.statusCode,
      error: STATUS_TEXT[reply.statusCode] ?? "Error",
      message: e.message,
    });
  }

  findErrorHandler(): AnyFn | null {
    return this.errorHandlerFn;
  }
  findNotFoundHandler(): AnyFn | null {
    return this.notFoundHandlerFn;
  }
  allRequestDecorators(): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const k in this.requestDecorators) out[k] = this.requestDecorators[k];
    return out;
  }
  allReplyDecorators(): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const k in this.replyDecorators) out[k] = this.replyDecorators[k];
    return out;
  }
}

function createChild(parent: Instance, prefix: string): Instance {
  const child = Object.create(parent) as Instance;
  child.prefix = parent.prefix + prefix;
  const hooks = {} as Hooks;
  for (const name of HOOK_NAMES) hooks[name] = [...parent.hooks[name]];
  child.hooks = hooks;
  child.parsers = new Map(parent.parsers);
  child.requestDecorators = Object.create(parent.requestDecorators) as Record<string, unknown>;
  child.replyDecorators = Object.create(parent.replyDecorators) as Record<string, unknown>;
  return child;
}

async function runHooks(
  hooks: AnyFn[],
  instance: Instance,
  req: LiteRequest,
  reply: LiteReply,
): Promise<void> {
  for (const hook of hooks) {
    await callHook(hook, instance, [req, reply]);
    if (reply.sent) return;
  }
}

function splitUrl(url: string): [string, string] {
  const q = url.indexOf("?");
  return q === -1 ? [url, ""] : [url.slice(0, q), url.slice(q + 1)];
}

function parseQuery(query: string): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = Object.create(null) as Record<
    string,
    string | string[]
  >;
  if (!query) return out;
  for (const [k, v] of new URLSearchParams(query)) {
    const prev = out[k];
    out[k] = prev === undefined ? v : Array.isArray(prev) ? [...prev, v] : [prev, v];
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ body parsing

const BODY_METHODS = new Set([
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
  "SEARCH",
  "PROPFIND",
  "PROPPATCH",
  "LOCK",
  "REPORT",
  "MKCALENDAR",
]);

function hasForbiddenKeys(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasForbiddenKeys);
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (key === "__proto__") return true;
      if (key === "constructor") {
        const c = (value as Record<string, unknown>).constructor;
        if (c && typeof c === "object" && "prototype" in c) return true;
      }
      if (hasForbiddenKeys((value as Record<string, unknown>)[key])) return true;
    }
  }
  return false;
}

async function parseBody(instance: Instance, route: Route, req: LiteRequest): Promise<unknown> {
  const raw = req.raw;
  if (!BODY_METHODS.has(raw.method)) return undefined;
  const contentType = raw.headers["content-type"];
  const length = raw.headers["content-length"];
  const hasBody = length !== undefined || raw.headers["transfer-encoding"] !== undefined;
  if (!hasBody) return undefined;
  if (contentType === undefined) {
    if (length === "0" || raw.body.length === 0) return undefined;
    throw fstError("FST_ERR_CTP_INVALID_MEDIA_TYPE", 415, "Unsupported Media Type");
  }
  const mediaType = contentType.split(";")[0].trim().toLowerCase();
  const custom = instance.parsers.get(mediaType);
  if (custom) return custom(req, raw.body);

  const limit = (route.options.bodyLimit as number | undefined) ?? instance.root.bodyLimit;
  if (raw.body.length > limit)
    throw fstError("FST_ERR_CTP_BODY_TOO_LARGE", 413, "Request body is too large");

  if (mediaType === "application/json" || mediaType.endsWith("+json")) {
    const text = raw.body.toString("utf8");
    if (text === "") {
      throw fstError(
        "FST_ERR_CTP_EMPTY_JSON_BODY",
        400,
        "Body cannot be empty when content-type is set to 'application/json'",
      );
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      const e = err as Error & { statusCode?: number };
      e.statusCode = 400;
      throw e;
    }
    if (hasForbiddenKeys(parsed)) {
      throw Object.assign(new SyntaxError("Object contains forbidden prototype property"), {
        statusCode: 400,
      });
    }
    return parsed;
  }
  if (mediaType === "text/plain") return raw.body.toString("utf8");
  throw fstError("FST_ERR_CTP_INVALID_MEDIA_TYPE", 415, `Unsupported Media Type: ${contentType}`);
}

// ------------------------------------------------------------------------------------------------ validation

function validate(route: Route, req: LiteRequest): void {
  const parts: Array<[keyof Route["validators"], string, string]> = [
    ["params", "params", "params"],
    ["body", "body", "body"],
    ["querystring", "query", "querystring"],
    ["headers", "headers", "headers"],
  ];
  for (const [key, prop, dataVar] of parts) {
    const fn = route.validators[key];
    if (!fn) continue;
    const value = req[prop];
    let result: any;
    try {
      result = fn(value === undefined ? null : value);
    } catch (err) {
      (err as { statusCode?: number }).statusCode = 500;
      throw err;
    }
    if (result?.error) {
      const errors = result.error;
      if (errors instanceof Error) {
        const e = errors as Error & Record<string, unknown>;
        e.statusCode ??= 400;
        e.code ??= "FST_ERR_VALIDATION";
        e.validationContext ??= dataVar;
        throw e;
      }
      const e = defaultSchemaErrorFormatter(errors as any[], dataVar) as Error &
        Record<string, unknown>;
      e.statusCode = 400;
      e.code = "FST_ERR_VALIDATION";
      e.validation = errors;
      e.validationContext = dataVar;
      throw e;
    }
    if (result && typeof result === "object" && "value" in result) req[prop] = result.value;
  }
}

// ------------------------------------------------------------------------------------------------ inject response

class InjectResponse {
  statusCode: number;
  statusMessage: string;
  headers: Record<string, string | string[]>;
  rawPayload: Buffer;
  constructor(res: RawResponse) {
    this.statusCode = res.statusCode;
    this.statusMessage = STATUS_TEXT[res.statusCode] ?? "";
    this.headers = res.headers;
    this.rawPayload = res.body;
  }
  get body(): string {
    return this.rawPayload.toString("utf8");
  }
  get payload(): string {
    return this.body;
  }
  json<T = any>(): T {
    return JSON.parse(this.body) as T;
  }
  get cookies(): Array<Record<string, unknown>> {
    const raw = this.headers["set-cookie"];
    return [raw ?? []].flat().map(parseSetCookie);
  }
}

/** set-cookie-parser semantics, as light-my-request exposes them. */
function parseSetCookie(header: string): Record<string, unknown> {
  const [pair = "", ...attrs] = header.split(";");
  const eq = pair.indexOf("=");
  const cookie: Record<string, unknown> = {
    name: pair.slice(0, eq).trim(),
    value: safeDecode(pair.slice(eq + 1).trim()) ?? pair.slice(eq + 1).trim(),
  };
  for (const attr of attrs) {
    const i = attr.indexOf("=");
    const key = (i === -1 ? attr : attr.slice(0, i)).trim().toLowerCase();
    const value = i === -1 ? "" : attr.slice(i + 1).trim();
    if (key === "expires") cookie.expires = new Date(value);
    else if (key === "max-age") cookie.maxAge = Number(value);
    else if (key === "secure") cookie.secure = true;
    else if (key === "httponly") cookie.httpOnly = true;
    else if (key === "samesite") cookie.sameSite = value;
    else if (key === "partitioned") cookie.partitioned = true;
    else cookie[key] = value;
  }
  return cookie;
}

// ------------------------------------------------------------------------------------------------ factory

function defaultGenReqId(): string {
  return crypto.randomUUID();
}

export default function Fastify(options: Record<string, any> = {}): LiteInstance {
  const logOpts = options.logger as
    { level?: string; redact?: { paths?: string[] } | string[] } | boolean | undefined;
  const redactOpt = typeof logOpts === "object" ? logOpts.redact : undefined;
  const redact = redactKeys(Array.isArray(redactOpt) ? redactOpt : redactOpt?.paths);
  const level =
    typeof logOpts === "object" ? (logOpts.level ?? "info") : logOpts ? "info" : "silent";
  const instance = new Instance();
  instance.root = {
    routes: [],
    pending: Promise.resolve(),
    ready: null,
    closed: false,
    options,
    trust: compileTrust(options.trustProxy),
    bodyLimit: (options.bodyLimit as number | undefined) ?? 1024 * 1024,
    genReqId: (options.genReqId as AnyFn | undefined) ?? defaultGenReqId,
    log: createLogger(level, {}, redact),
  };
  const hooks = {} as Hooks;
  for (const name of HOOK_NAMES) hooks[name] = [];
  instance.hooks = hooks;
  instance.parsers = new Map();
  instance.requestDecorators = {};
  instance.replyDecorators = {};
  instance.rootInstance = instance;
  return instance;
}

export { Fastify as fastify };
