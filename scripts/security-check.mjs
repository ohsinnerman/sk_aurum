#!/usr/bin/env node
// Live security check for a deployed SK AURUM site and API: basic attacks, run from outside.
//
//   node scripts/security-check.mjs https://<site> https://<api> [--media https://<public media origin>]
//   pnpm security:check https://<site> https://<api>
//
// Safe to run against production. It changes no data and signs nobody in:
// - every admin request carries no session or a forged one, so it must be refused before reaching the database;
// - login attempts use random e-mail addresses that do not exist, so no real account is ever locked;
// - form attacks send bodies that fail validation (or are too large), so nothing is stored or e-mailed.
// It does send a short burst (6 logins for one made-up address) to confirm the login rate limit.
// Exits non-zero if any check fails. Needs Node 22+. Behind an HTTPS proxy, run with NODE_USE_ENV_PROXY=1.

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args.splice(i, 2)[1];
};
const mediaArg = flag("--media");
const [siteArg = process.env.SITE_URL, apiArg = process.env.API_URL] = args;
if (!siteArg || !apiArg) {
  console.error(
    "usage: node scripts/security-check.mjs <site origin> <api origin> [--media <media origin>]",
  );
  process.exit(2);
}
const SITE = siteArg.replace(/\/$/, "");
const API = apiArg.replace(/\/$/, "");
const V1 = `${API}/api/v1`;
const MEDIA = mediaArg?.replace(/\/$/, "");
const EVIL = "https://evil.example";

let pass = 0;
const failures = [];
const skipped = [];
let section = "";
const heading = (t) => {
  section = t;
  console.log(`\n${t}`);
};
const check = (name, ok, detail = "") => {
  if (ok) {
    pass++;
    console.log(`  ok    ${name}`);
  } else {
    failures.push(`${section}: ${name}${detail ? ` (${detail})` : ""}`);
    console.log(`  FAIL  ${name}${detail ? `  -> ${detail}` : ""}`);
  }
};

async function req(url, { method = "GET", headers = {}, body, redirect = "manual" } = {}) {
  const res = await fetch(url, {
    method,
    headers,
    body,
    redirect,
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, headers: res.headers, text, json };
}
const jsonPost = (url, data, headers = {}) =>
  req(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof data === "string" ? data : JSON.stringify(data),
  });
const randomEmail = () => `nobody-${crypto.randomUUID().slice(0, 8)}@example.invalid`;
/** A response body must never carry stack traces, file paths or driver errors. */
const leaks = (text) =>
  /\bat [\w.<>]+ \(|node_modules|\/src\/|prisma|sqlite|D1_ERROR|stack/i.test(text);
const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");

const ID = "cmxspdgyx0000u0v9rtj8wfhs"; // any id-shaped value: the request must be refused before lookup
const ADMIN_READS = [
  "/admin/me",
  "/admin/content",
  "/admin/categories",
  `/admin/categories/${ID}`,
  "/admin/items",
  `/admin/items/${ID}`,
  "/admin/media",
  "/admin/enquiries",
  "/admin/enquiries/export.csv",
  "/admin/careers/openings",
  "/admin/careers/interests",
  "/admin/careers/interests/export.csv",
  "/admin/settings",
  "/admin/users",
  "/admin/audit",
];
const ADMIN_WRITES = [
  ["PUT", "/admin/content/hero"],
  ["POST", "/admin/categories"],
  ["PATCH", `/admin/categories/${ID}`],
  ["DELETE", `/admin/categories/${ID}`],
  ["POST", "/admin/items"],
  ["DELETE", `/admin/items/${ID}`],
  ["POST", `/admin/items/${ID}/publish`],
  ["POST", "/admin/media"],
  ["DELETE", `/admin/media/${ID}`],
  ["DELETE", "/admin/enquiries/by-email"],
  ["POST", "/admin/careers/openings"],
  ["PUT", "/admin/settings"],
  ["POST", "/admin/publish"],
  ["POST", "/admin/users"],
  ["DELETE", `/admin/users/${ID}`],
];

console.log(`Site:  ${SITE}\nAPI:   ${API}${MEDIA ? `\nMedia: ${MEDIA}` : ""}`);

// ---------------------------------------------------------------------------------------------------------------
heading("1. Transport and security headers");
{
  const plain = await req(API.replace(/^https:/, "http:") + "/api/v1/health").catch(() => null);
  check(
    "plain HTTP to the API is redirected to HTTPS or refused",
    !plain ||
      (plain.status >= 300 &&
        plain.status < 400 &&
        /^https:/.test(plain.headers.get("location") ?? "")) ||
      plain.status === 403,
    plain ? `status ${plain.status}` : "",
  );
  const api = await req(`${V1}/health`);
  const h = api.headers;
  check(
    "API: Strict-Transport-Security",
    /max-age=\d{7,}/.test(h.get("strict-transport-security") ?? ""),
  );
  check("API: X-Content-Type-Options nosniff", h.get("x-content-type-options") === "nosniff");
  check(
    "API: framing blocked",
    /deny|sameorigin/i.test(h.get("x-frame-options") ?? "") ||
      /frame-ancestors 'none'/.test(h.get("content-security-policy") ?? ""),
  );
  check("API: no X-Powered-By", !h.get("x-powered-by"));
  check("API: X-Request-Id for tracing", !!h.get("x-request-id"));

  for (const path of ["/", "/admin/login"]) {
    const s = await req(SITE + path);
    const csp = s.headers.get("content-security-policy") ?? "";
    check(`site ${path}: CSP present`, csp.length > 0);
    check(`site ${path}: CSP frame-ancestors 'none'`, csp.includes("frame-ancestors 'none'"));
    check(`site ${path}: CSP object-src 'none'`, csp.includes("object-src 'none'"));
    check(
      `site ${path}: no remote script hosts`,
      !/script-src[^;]*https?:/.test(csp),
      csp.match(/script-src[^;]*/)?.[0],
    );
    check(
      `site ${path}: Strict-Transport-Security`,
      /max-age=\d{7,}/.test(s.headers.get("strict-transport-security") ?? ""),
    );
    check(`site ${path}: nosniff`, s.headers.get("x-content-type-options") === "nosniff");
    check(`site ${path}: Referrer-Policy`, !!s.headers.get("referrer-policy"));
    check(`site ${path}: no X-Powered-By`, !s.headers.get("x-powered-by"));
  }
  const login = await req(`${SITE}/admin/login`);
  check(
    "admin pages are not indexable",
    /noindex/i.test((login.headers.get("x-robots-tag") ?? "") + login.text),
  );
  const robots = await req(`${SITE}/robots.txt`);
  check("robots.txt disallows /admin", /Disallow: \/admin/.test(robots.text));
}

// ---------------------------------------------------------------------------------------------------------------
heading("2. CORS");
{
  const pre = (origin) =>
    req(`${V1}/enquiries`, {
      method: "OPTIONS",
      headers: {
        origin,
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
      },
    });
  const good = await pre(SITE);
  check(
    "the site's own origin is allowed",
    good.headers.get("access-control-allow-origin") === SITE,
  );
  for (const origin of [
    EVIL,
    "null",
    `${SITE}.evil.example`,
    SITE.replace("https://", "https://evil"),
  ]) {
    const r = await pre(origin);
    check(
      `origin ${origin} gets no Access-Control-Allow-Origin`,
      !r.headers.get("access-control-allow-origin"),
      r.headers.get("access-control-allow-origin") ?? "",
    );
  }
  const me = await req(`${V1}/admin/me`, { headers: { origin: EVIL } });
  check(
    "credentialed admin read from an evil origin is not readable",
    !me.headers.get("access-control-allow-origin"),
  );
  check(
    "…and is refused anyway (no session)",
    me.status === 401 || me.status === 403,
    `status ${me.status}`,
  );
}

// ---------------------------------------------------------------------------------------------------------------
heading("3. Admin API without a session");
{
  for (const path of ADMIN_READS) {
    const r = await req(V1 + path);
    check(`GET ${path} -> 401`, r.status === 401, `status ${r.status}`);
  }
  for (const [method, path] of ADMIN_WRITES) {
    const r = await req(V1 + path, {
      method,
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    check(
      `${method} ${path} -> 401/403`,
      r.status === 401 || r.status === 403,
      `status ${r.status}`,
    );
  }
  const viaSite = await req(`${SITE}/api/v1/admin/me`);
  check(
    "GET /admin/me through the site proxy -> 401",
    viaSite.status === 401,
    `status ${viaSite.status}`,
  );
}

// ---------------------------------------------------------------------------------------------------------------
heading("4. Forged sessions and CSRF");
{
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: ID, role: "OWNER", sid: ID, iat: now, exp: now + 900 };
  const forged = {
    "alg=none token": `${b64url({ alg: "none", typ: "JWT" })}.${b64url(claims)}.`,
    "token signed with a guessed secret": `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url(claims)}.${Buffer.from("x".repeat(32)).toString("base64url")}`,
    "garbage token": "not-a-jwt",
    "empty token": "",
  };
  for (const [name, token] of Object.entries(forged)) {
    const r = await req(`${V1}/admin/me`, { headers: { cookie: `ska_at=${token}` } });
    check(`${name} -> 401`, r.status === 401, `status ${r.status}`);
    const b = await req(`${V1}/admin/users`, { headers: { authorization: `Bearer ${token}` } });
    check(`${name} as a Bearer header -> 401`, b.status === 401, `status ${b.status}`);
  }
  const refresh = await req(`${V1}/admin/auth/refresh`, {
    method: "POST",
    headers: { cookie: "ska_rt=forged.refresh.token", "x-csrf-token": "x" },
  });
  check(
    "forged refresh token -> 401/403",
    refresh.status === 401 || refresh.status === 403,
    `status ${refresh.status}`,
  );
  const csrf = await req(`${V1}/admin/settings`, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      cookie: `ska_at=${forged["alg=none token"]}; ska_csrf=a`,
      "x-csrf-token": "a",
    },
    body: "{}",
  });
  check(
    "forged session with matching made-up CSRF pair -> 401/403",
    csrf.status === 401 || csrf.status === 403,
    `status ${csrf.status}`,
  );
}

// ---------------------------------------------------------------------------------------------------------------
heading("5. Login attacks (made-up accounts only)");
{
  const unknown = await jsonPost(`${V1}/admin/auth/login`, {
    email: randomEmail(),
    password: "Wrong-password-123",
  });
  check("unknown account -> 401", unknown.status === 401, `status ${unknown.status}`);
  check("no Set-Cookie on a failed login", !unknown.headers.get("set-cookie"));
  const msg = unknown.json?.error?.message ?? "";
  check(
    "generic message (does not say which part was wrong)",
    !/not found|no such|unknown user|does not exist/i.test(msg),
    msg,
  );

  const sqli = await jsonPost(`${V1}/admin/auth/login`, {
    email: "' OR '1'='1' --@example.com",
    password: "' OR '1'='1",
  });
  check(
    "SQL injection in login -> 400/401",
    sqli.status === 400 || sqli.status === 401,
    `status ${sqli.status}`,
  );
  const op = await jsonPost(`${V1}/admin/auth/login`, {
    email: { $ne: null },
    password: { $ne: null },
  });
  check("operator objects in login -> 400", op.status === 400, `status ${op.status}`);
  const proto = await jsonPost(
    `${V1}/admin/auth/login`,
    '{"email":"a@b.co","password":"x","__proto__":{"role":"OWNER"}}',
  );
  check(
    "__proto__ pollution in login -> 400/401",
    proto.status === 400 || proto.status === 401,
    `status ${proto.status}`,
  );

  // Rate limits are per client IP. Some networks (cloud sandboxes, mobile carriers, VPN pools) leave through a
  // different IP from one request to the next, which resets the count. Try up to 12 times; only report a failure if
  // the IP stayed the same throughout and no attempt was limited.
  const ipOf = async () => (await req(`${API}/cdn-cgi/trace`)).text.match(/^ip=(.+)$/m)?.[1];
  const email = randomEmail();
  const statuses = [];
  const ips = new Set();
  for (let i = 0; i < 12 && !statuses.includes(429); i++) {
    ips.add(await ipOf());
    statuses.push(
      (await jsonPost(`${V1}/admin/auth/login`, { email, password: `Wrong-password-${i}` })).status,
    );
  }
  if (statuses.includes(429)) {
    check(
      `brute force: login limited after ${statuses.indexOf(429)} attempts (429)`,
      statuses.indexOf(429) <= 10,
      statuses.join(","),
    );
  } else if (ips.size > 1 || ips.has(undefined)) {
    skipped.push("login rate limit: this machine's public IP kept changing; run from a fixed IP");
    console.log(
      "  skip  brute force rate limit (public IP kept changing: run from a fixed-IP machine)",
    );
  } else {
    check("brute force: login limited (429) within 6 attempts", false, statuses.join(","));
  }
}

// ---------------------------------------------------------------------------------------------------------------
heading("6. Injection and malformed input on public endpoints");
{
  const paths = [
    "/categories/' OR 1=1 --",
    "/categories/electronics' UNION SELECT * FROM AdminUser --",
    "/categories/..%2f..%2f..%2fetc%2fpasswd",
    "/categories/%00",
    "/categories/" + "a".repeat(5000),
  ];
  for (const p of paths) {
    const r = await req(V1 + p.replace(/ /g, "%20"));
    check(
      `GET ${p.slice(0, 60)} -> 4xx, no leak`,
      r.status >= 400 && r.status < 500 && !leaks(r.text),
      `status ${r.status}`,
    );
  }
  // Bodies that fail validation (no name / bad e-mail), so nothing is stored or mailed.
  const bad = [
    ["empty body", {}],
    ["SQL in fields", { name: "'; DROP TABLE Enquiry; --", email: "not-an-email" }],
    ["operator objects", { name: { $gt: "" }, email: { $ne: null } }],
    ["script tags", { name: "<script>alert(1)</script>", email: "javascript:alert(1)" }],
  ];
  for (const [name, body] of bad) {
    const r = await jsonPost(`${V1}/enquiries`, body);
    check(
      `enquiry with ${name} -> 400, no leak`,
      r.status === 400 && !leaks(r.text),
      `status ${r.status}`,
    );
  }
  const broken = await jsonPost(`${V1}/enquiries`, '{"name": "x", ');
  check(
    "broken JSON -> 400, no leak",
    broken.status === 400 && !leaks(broken.text),
    `status ${broken.status}`,
  );
  const big = await jsonPost(
    `${V1}/enquiries`,
    JSON.stringify({ name: "x", message: "A".repeat(2 * 1024 * 1024) }),
  );
  check("2 MB body -> 413", big.status === 413, `status ${big.status}`);
  const xml = await req(`${V1}/enquiries`, {
    method: "POST",
    headers: { "content-type": "application/xml" },
    body: "<a/>",
  });
  check("XML body -> 4xx", xml.status >= 400 && xml.status < 500, `status ${xml.status}`);
  const careers = await jsonPost(`${V1}/careers/interest`, {
    name: "<img src=x onerror=alert(1)>",
  });
  check(
    "careers interest with invalid body -> 400",
    careers.status === 400,
    `status ${careers.status}`,
  );
  const nf = await req(`${V1}/definitely-not-a-route`);
  check(
    "unknown API route -> 404 JSON, no leak",
    nf.status === 404 && !leaks(nf.text),
    `status ${nf.status}`,
  );
  const trace = await req(`${V1}/health`, { method: "TRACE" }).catch(() => ({
    status: 0,
    text: "",
  }));
  check("TRACE is not echoed", !/TRACE \/api/.test(trace.text), `status ${trace.status}`);
}

// ---------------------------------------------------------------------------------------------------------------
heading("7. Website attacks");
{
  const payload = `"><script>alert(1)</script>`;
  const reflected = await req(`${SITE}/products?category=${encodeURIComponent(payload)}`);
  check("reflected XSS in ?category= is not reflected raw", !reflected.text.includes(payload));
  const nf = await req(`${SITE}/${encodeURIComponent(payload)}`);
  check(
    "XSS in a 404 path is not reflected raw",
    nf.status === 404 && !nf.text.includes(payload),
    `status ${nf.status}`,
  );
  for (const p of [
    "/.env",
    "/.git/config",
    "/wrangler.jsonc",
    "/package.json",
    "/.open-next/worker.js",
    "/_next/../wrangler.jsonc",
    "/server-functions/default/index.mjs",
  ]) {
    const r = await req(SITE + p);
    check(
      `GET ${p} is not served`,
      r.status === 404 || (r.status >= 300 && r.status < 400),
      `status ${r.status}`,
    );
  }
  for (const p of ["/docs", "/docs/json", "/api/v1/docs", "/openapi.json"]) {
    const r = await req(API + p);
    check(`API ${p} (OpenAPI docs) is not public`, r.status === 404, `status ${r.status}`);
  }
  const revalidate = [
    ["no secret", {}],
    ["wrong secret", { "x-revalidate-secret": "guess", authorization: "Bearer guess" }],
  ];
  for (const [name, headers] of revalidate) {
    const r = await req(`${SITE}/api/revalidate`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: '{"tags":["content"]}',
    });
    check(`POST /api/revalidate with ${name} -> 401`, r.status === 401, `status ${r.status}`);
  }
  const redirect = await req(
    `${SITE}/admin/login?next=${encodeURIComponent(EVIL)}&redirect=${encodeURIComponent(EVIL)}`,
  );
  check(
    "login page does not redirect off-site",
    !(redirect.headers.get("location") ?? "").startsWith(EVIL),
    redirect.headers.get("location") ?? "",
  );
  const hostHeader = await req(`${SITE}/`, { headers: { "x-forwarded-host": "evil.example" } });
  check("X-Forwarded-Host does not poison links", !hostHeader.text.includes("evil.example"));
}

// ---------------------------------------------------------------------------------------------------------------
if (MEDIA) {
  heading("8. Public media bucket");
  const root = await req(`${MEDIA}/`);
  check(
    "bucket root does not list files",
    !/<ListBucketResult|<Contents>/.test(root.text),
    `status ${root.status}`,
  );
  const list = await req(`${MEDIA}/?list-type=2`);
  check(
    "S3-style listing is refused",
    !/<ListBucketResult|<Contents>/.test(list.text),
    `status ${list.status}`,
  );
  const put = await req(`${MEDIA}/security-check.txt`, { method: "PUT", body: "x" });
  check("anonymous upload is refused", put.status >= 400, `status ${put.status}`);
}

// ---------------------------------------------------------------------------------------------------------------
console.log(`\nPassed: ${pass}   Failed: ${failures.length}   Skipped: ${skipped.length}`);
for (const s of skipped) console.log(`  skipped: ${s}`);
if (failures.length) {
  console.log("\nFailures:");
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
console.log("Security check passed");
