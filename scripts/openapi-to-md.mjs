#!/usr/bin/env node
// Generates docs/API.md from backend/openapi.json.
//
//   pnpm --filter backend openapi:export   # refresh backend/openapi.json from the running code
//   node scripts/openapi-to-md.mjs         # regenerate docs/API.md
//   node scripts/openapi-to-md.mjs --check # exit 1 if docs/API.md is out of date
//
// Zero dependencies. The hand-written overview (envelopes, auth, CSRF, limits) lives in
// OVERVIEW below; everything after it is derived from the spec. Run `pnpm format` afterwards:
// the committed file is Prettier-formatted, and --check compares after the same formatting step
// is applied by CI via `pnpm format:check`.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const specPath = resolve(root, "backend/openapi.json");
const outPath = resolve(root, "docs/API.md");

const spec = JSON.parse(readFileSync(specPath, "utf8"));

const TAG_TITLES = {
  health: "Health",
  public: "Public",
  "admin-auth": "Admin: authentication",
  "admin-content": "Admin: content blocks",
  "admin-categories": "Admin: categories",
  "admin-items": "Admin: items",
  "admin-media": "Admin: media",
  "admin-enquiries": "Admin: enquiries",
  "admin-careers": "Admin: careers",
  "admin-settings": "Admin: settings",
  "admin-publish": "Admin: publish",
  "admin-users": "Admin: users",
  "admin-audit": "Admin: audit log",
};

const OVERVIEW = `# API reference

> Generated from \`backend/openapi.json\` by \`scripts/openapi-to-md.mjs\`. Do not edit by hand:
> change the route schemas in \`backend/src/modules/*\`, run \`pnpm --filter backend openapi:export\`,
> then \`node scripts/openapi-to-md.mjs\` and \`pnpm format\`.
> The live, interactive version is served by the API itself at \`<API_URL>/docs\` (JSON at \`<API_URL>/docs/json\`).
> The human-written contract between the frontend and the API is [API_CONTRACT.md](API_CONTRACT.md).

Base path: \`/api/v1\`. JSON everywhere. Timestamps are ISO-8601 UTC strings.

## Conventions

### Success and error envelopes

| Case              | Shape                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------- |
| Success           | \`{ "data": ... }\`. Lists may add \`"meta": { "page", "pageSize", "total" }\`                    |
| Error             | \`{ "error": { "code": string, "message": string, "details"?: unknown, "requestId": string } }\` |
| No content (204)  | Empty body (logout)                                                                           |

Every response carries an \`X-Request-Id\` header. Quote it when reporting a problem: the same id is in the
server logs and in \`error.requestId\`.

### Error codes

| Code                     | HTTP | Meaning                                                              |
| ------------------------ | ---- | -------------------------------------------------------------------- |
| \`VALIDATION_ERROR\`       | 400  | Body, query or params failed validation. \`details\` lists the fields. |
| \`UNAUTHENTICATED\`        | 401  | No valid session (or wrong email or password on login).              |
| \`FORBIDDEN\`              | 403  | Signed in but not allowed (role, CSRF failure, origin not allowed).  |
| \`NOT_FOUND\`              | 404  | Unknown id or slug.                                                  |
| \`CONFLICT\`               | 409  | Duplicate, or the operation conflicts with existing data.            |
| \`PAYLOAD_TOO_LARGE\`      | 413  | Body over 1 MB, or an upload over 5 MB.                              |
| \`UNSUPPORTED_MEDIA_TYPE\` | 415  | Upload is not a JPEG, PNG, WebP or AVIF image (checked by content).  |
| \`RATE_LIMITED\`           | 429  | Too many requests. Honour the \`Retry-After\` header.                  |
| \`INTERNAL\`               | 500  | Unexpected error. Details are never exposed outside development.     |
| \`UNAVAILABLE\`            | 503  | A dependency (database, site settings) is not ready.                 |

### Authentication (admin only)

The public endpoints need no authentication. Everything under \`/admin\` uses cookies set by
\`POST /admin/auth/login\`; there are no API keys and no bearer tokens.

| Cookie     | Purpose                                  | Lifetime                       | Scope                         |
| ---------- | ---------------------------------------- | ------------------------------ | ----------------------------- |
| \`ska_at\`   | Signed access token (JWT), \`HttpOnly\`    | \`ACCESS_TOKEN_TTL\` (15 minutes) | whole API                     |
| \`ska_rt\`   | Rotating refresh token, \`HttpOnly\`       | \`REFRESH_TOKEN_TTL_DAYS\` (7)    | only \`/api/v1/admin/auth\`     |
| \`ska_csrf\` | CSRF token, readable by the admin UI     | same as the refresh token      | whole API                     |

\`SameSite=Lax\` on all three; \`Secure\` when \`COOKIE_SECURE=true\` (required in production). Because the site and the
API live on different domains in production, the admin UI calls the API through a same-origin rewrite of
\`/api/v1/*\` on the site, which keeps the cookies first-party. See [ARCHITECTURE.md](ARCHITECTURE.md).

Flow: \`login\` sets the three cookies. When the access token expires, \`POST /admin/auth/refresh\` rotates the
refresh token and returns a fresh CSRF token. \`logout\` revokes the session. Presenting an already-used refresh token
revokes the whole token family (theft detection). Five failed logins lock the account for 15 minutes.

Roles: \`OWNER\` can do everything; \`EDITOR\` cannot read or change settings, manage users, read the audit log or
delete by email. Those endpoints are marked "OWNER only" below.

### CSRF

State-changing admin requests (anything other than GET, HEAD, OPTIONS) must send the value of the \`ska_csrf\`
cookie in an \`x-csrf-token\` header (double-submit). The token is also bound to the session server-side, so a
token from another session is rejected with 403 \`FORBIDDEN\`. \`login\`, \`refresh\` and \`logout\` additionally reject
a browser \`Origin\` that is not listed in \`CORS_ORIGINS\`.

### Rate limits

Counters are per client IP and kept in memory, so they reset when the API restarts and are per instance.

| Scope                                    | Limit                       |
| ---------------------------------------- | --------------------------- |
| Every route (global)                     | 100 requests per minute     |
| \`POST /enquiries\`, \`POST /careers/interest\` | 5 per hour                  |
| \`POST /admin/auth/login\`                 | 5 per 15 minutes, per IP and email |

Over the limit: 429 with code \`RATE_LIMITED\` and a \`Retry-After\` header (seconds).

### Idempotency

\`POST /enquiries\` accepts an optional \`Idempotency-Key\` header (8 to 128 characters). Repeating a key with the same
body within 24 hours returns the original 201 instead of creating a second enquiry, so a retry after a network
error never duplicates a lead. Reusing a key with a different body returns 409. The site sends a fresh UUID per
submission.

### Anti-spam (public forms)

Both public forms carry a hidden \`website\` field (honeypot, must be empty) and \`startedAt\` (epoch milliseconds
when the form rendered). A filled honeypot or a submission faster than 3 seconds gets the same 201 as a real one
and is silently discarded, so bots learn nothing.

### Caching

\`GET /content\`, \`/categories\`, \`/categories/{slug}\` and \`/careers/openings\` are served from an in-memory LRU
cache, cleared on any admin write. They send \`Cache-Control: public, max-age=60, stale-while-revalidate=300\`
and a weak \`ETag\`; send \`If-None-Match\` to get a 304. Form submissions send \`Cache-Control: no-store\`.

### CORS

Only origins in \`CORS_ORIGINS\` get CORS headers, with credentials allowed. Exposed headers:
\`X-Request-Id\`, \`ETag\`, \`Retry-After\`.
`;

/* ---------------------------------------------------------------------------------- */
/* Schema helpers                                                                      */
/* ---------------------------------------------------------------------------------- */

/** Resolves a local $ref ("#/components/schemas/X"). The current spec has none, but stay safe. */
function deref(schema) {
  let s = schema;
  let guard = 0;
  while (s && typeof s === "object" && s.$ref && guard++ < 10) {
    const parts = s.$ref.replace(/^#\//, "").split("/");
    s = parts.reduce((acc, p) => (acc ? acc[p] : undefined), spec);
  }
  return s ?? {};
}

function constraints(s) {
  const out = [];
  if (s.enum) out.push(`one of ${s.enum.map((v) => `\`${JSON.stringify(v)}\``).join(", ")}`);
  if (s.format && s.format !== "email") out.push(`format ${s.format}`);
  if (s.format === "email") out.push("email");
  if (s.minLength !== undefined || s.maxLength !== undefined) {
    out.push(`length ${s.minLength ?? 0} to ${s.maxLength ?? "any"}`);
  }
  if (s.minimum !== undefined && s.minimum !== 0) out.push(`min ${s.minimum}`);
  if (s.maximum !== undefined && s.maximum < Number.MAX_SAFE_INTEGER) out.push(`max ${s.maximum}`);
  if (s.minItems !== undefined) out.push(`at least ${s.minItems} item(s)`);
  if (s.maxItems !== undefined) out.push(`at most ${s.maxItems} item(s)`);
  if (s.nullable) out.push("nullable");
  if (s.default !== undefined) out.push(`default \`${JSON.stringify(s.default)}\``);
  return out;
}

/** Short TypeScript-like type string. Objects are expanded up to `depth`. */
function typeOf(schema, depth = 2) {
  const s = deref(schema);
  if (s.anyOf || s.oneOf) {
    const parts = (s.anyOf ?? s.oneOf).map((p) => typeOf(p, depth));
    return [...new Set(parts)].join(" | ");
  }
  if (s.allOf) return s.allOf.map((p) => typeOf(p, depth)).join(" & ");
  if (s.enum) return s.enum.map((v) => JSON.stringify(v)).join(" | ");
  if (s.const !== undefined) return JSON.stringify(s.const);
  const t = Array.isArray(s.type) ? s.type : s.type ? [s.type] : [];
  if (t.length === 0) return Object.keys(s).length === 0 ? "unknown" : "object";
  return t
    .map((one) => {
      if (one === "array") return `${wrap(typeOf(s.items ?? {}, depth))}[]`;
      if (one === "object") {
        const props = s.properties ?? {};
        const keys = Object.keys(props);
        if (keys.length === 0) {
          return s.additionalProperties && typeof s.additionalProperties === "object"
            ? `Record<string, ${typeOf(s.additionalProperties, depth - 1)}>`
            : "object";
        }
        if (depth <= 0) return "object";
        const required = new Set(s.required ?? []);
        const inner = keys
          .map((k) => `${k}${required.has(k) ? "" : "?"}: ${typeOf(props[k], depth - 1)}`)
          .join("; ");
        return `{ ${inner} }`;
      }
      if (one === "integer") return "integer";
      return one;
    })
    .join(" | ");
}

function wrap(t) {
  return /[|&{ ]/.test(t) ? `(${t})` : t;
}

/** Flattens an object schema into rows of { name, type, required, notes }. */
function fieldRows(schema, prefix = "", requiredHere = true) {
  const s = deref(schema);
  const rows = [];
  if (s.type === "object" && s.properties) {
    const required = new Set(s.required ?? []);
    for (const [name, raw] of Object.entries(s.properties)) {
      const prop = deref(raw);
      const full = `${prefix}${name}`;
      const isReq = requiredHere && required.has(name);
      rows.push({
        name: full,
        type: typeOf(prop, 0),
        required: isReq,
        notes: [prop.description, ...constraints(prop)].filter(Boolean).join("; "),
      });
      if (prop.type === "object" && prop.properties) {
        rows.push(...fieldRows(prop, `${full}.`, isReq));
      } else if (prop.type === "array" && deref(prop.items ?? {}).type === "object") {
        rows.push(...fieldRows(prop.items, `${full}[].`, isReq));
      }
    }
  }
  return rows;
}

const esc = (v) => String(v).replace(/\|/g, "\\|").replace(/\n/g, " ");

function table(headers, rows) {
  const head = `| ${headers.join(" | ")} |`;
  const sep = `| ${headers.map(() => "---").join(" | ")} |`;
  return [head, sep, ...rows.map((r) => `| ${r.map(esc).join(" | ")} |`)].join("\n");
}

/** The JSON body schema of a response or request body object, if any. */
function jsonSchema(content) {
  return content?.content?.["application/json"]?.schema;
}

function authNote(path, op) {
  if (!path.startsWith("/api/v1/admin")) return "none";
  if (path.startsWith("/api/v1/admin/auth/login")) return "none (sets cookies)";
  if (/\/admin\/auth\/(refresh|logout)$/.test(path)) return "refresh cookie + CSRF header";
  const ownerOnly = /OWNER only/i.test(op.summary ?? "");
  const mutating = op.method !== "GET";
  const parts = ["session cookie"];
  if (mutating && !path.endsWith("/auth/login")) parts.push("CSRF header");
  if (ownerOnly) parts.push("OWNER role");
  return parts.join(" + ");
}

/* ---------------------------------------------------------------------------------- */
/* Rendering                                                                           */
/* ---------------------------------------------------------------------------------- */

const operations = [];
for (const [path, item] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(item)) {
    if (!["get", "put", "post", "patch", "delete"].includes(method)) continue;
    operations.push({ ...op, path, method: method.toUpperCase() });
  }
}

const tagOrder = Object.keys(TAG_TITLES);
const byTag = new Map();
for (const op of operations) {
  const tag = op.tags?.[0] ?? "other";
  if (!byTag.has(tag)) byTag.set(tag, []);
  byTag.get(tag).push(op);
}
const tags = [...byTag.keys()].sort((a, b) => {
  const ia = tagOrder.indexOf(a);
  const ib = tagOrder.indexOf(b);
  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
});

const slug = (op) =>
  `${op.method}-${op.path.replace(/^\/api\/v1/, "")}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const out = [OVERVIEW];

out.push("## Endpoint index\n");
out.push(`${operations.length} endpoints. "Auth" lists what a request must carry.\n`);
out.push(
  table(
    ["Method", "Path", "Summary", "Auth"],
    operations.map((op) => [
      op.method,
      `\`${op.path.replace(/^\/api\/v1/, "")}\``,
      op.summary ?? "",
      authNote(op.path, op),
    ]),
  ),
);
out.push("");

for (const tag of tags) {
  out.push(`## ${TAG_TITLES[tag] ?? tag}\n`);
  for (const op of byTag.get(tag)) {
    const shortPath = op.path.replace(/^\/api\/v1/, "");
    out.push(`### ${op.method} ${shortPath}\n`);
    out.push(`<a id="${slug(op)}"></a>\n`);
    if (op.summary) out.push(`${op.summary}\n`);
    if (op.description) out.push(`${op.description}\n`);
    out.push(`Auth: ${authNote(op.path, op)}.\n`);

    const params = (op.parameters ?? []).map((p) => {
      const s = deref(p.schema ?? {});
      return [
        p.name,
        p.in,
        typeOf(s, 0),
        p.required ? "yes" : "no",
        [p.description, ...constraints(s)].filter(Boolean).join("; "),
      ];
    });
    if (params.length) {
      out.push("**Parameters**\n");
      out.push(table(["Name", "In", "Type", "Required", "Notes"], params));
      out.push("");
    }

    const bodySchema = jsonSchema(op.requestBody);
    if (bodySchema) {
      const rows = fieldRows(bodySchema).map((r) => [
        r.name,
        r.type,
        r.required ? "yes" : "no",
        r.notes,
      ]);
      out.push("**Request body** (`application/json`)\n");
      if (rows.length) {
        out.push(table(["Field", "Type", "Required", "Notes"], rows));
      } else {
        out.push(`\`${typeOf(bodySchema, 3)}\``);
      }
      out.push("");
    } else if (op.path === "/api/v1/admin/media" && op.method === "POST") {
      // The OpenAPI document does not model multipart bodies; this is stated in the route description.
      out.push("**Request body** (`multipart/form-data`)\n");
      out.push(
        table(
          ["Part", "Required", "Notes"],
          [
            ["file", "yes", "One JPEG, PNG, WebP or AVIF image, at most 5 MB, checked by content"],
            ["alt", "yes", "Non-empty alternative text"],
            ["categoryId", "no", "Attach to this category"],
            ["itemId", "no", "Attach to this item"],
          ],
        ),
      );
      out.push("");
    }

    const respRows = [];
    for (const [status, resp] of Object.entries(op.responses ?? {})) {
      const schema = jsonSchema(resp);
      let shape;
      if (status === "204") shape = "(empty)";
      else if (!schema) shape = resp.description === "Default Response" ? "" : resp.description;
      else if (/^[45]/.test(status)) shape = "error envelope";
      else shape = `\`${typeOf(schema, 4)}\``;
      respRows.push([status, shape]);
    }
    if (respRows.length) {
      out.push("**Responses**\n");
      out.push(table(["Status", "Body"], respRows));
      out.push("");
    }
  }
}

const text = `${out.join("\n").replace(/\n{3,}/g, "\n\n")}\n`;

if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(outPath, "utf8");
  } catch {
    // Missing file counts as out of date.
  }
  // The committed file is Prettier-formatted, so compare ignoring whitespace layout of tables.
  const squash = (v) => v.replace(/[\s|-]+/g, " ").trim();
  if (squash(current) !== squash(text)) {
    console.error("docs/API.md is out of date. Run: node scripts/openapi-to-md.mjs && pnpm format");
    process.exit(1);
  }
  console.log("docs/API.md is up to date");
} else {
  writeFileSync(outPath, text);
  console.log(`Wrote ${outPath} (${operations.length} endpoints)`);
}
