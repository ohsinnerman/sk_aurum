# Security

Threat model, controls, privacy and retention for SK AURUM. This is an informational brand site with a contact form and a small admin panel, so the assets are modest but real: **the admin account, enquirers' personal details, and the integrity of the published content**.

> **Not legal advice.** This document describes technical controls. It does not make the site compliant with any law. The privacy policy text is a draft only and **must be reviewed by a qualified lawyer, including alignment with India's Digital Personal Data Protection Act, 2023**, before launch. See [CLIENT_ASSETS_NEEDED.md](CLIENT_ASSETS_NEEDED.md).

**Incident contact:** the client email, **sumanthsumanth29060@gmail.com** (the same address that receives enquiries). Report a suspected vulnerability or breach there. The owner decides whether affected people must be told; get legal advice on notification duties.

## Threat model

Scope: the Next.js site and the API (both Cloudflare Workers), the D1 database, the R2 photo bucket and the mail provider. Out of scope: the visitors' devices, the registrar and the hosts' own platform security.

### Assets

| Asset                          | Why it matters                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| Admin accounts and sessions    | Control of the public content and of all stored enquiries                          |
| Enquiries and careers interest | Personal data (name, email, phone, free-text message): privacy law and trust       |
| Published content and images   | Brand integrity: defacement or a malicious image would be visible to every visitor |
| Secrets (JWT, CSRF, API keys)  | Forging sessions, sending mail as the brand, reading or deleting stored images     |
| Availability of the site       | Lost leads and a poor first impression                                             |

### Threats and controls

| Threat                                            | Control                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Password guessing and credential stuffing         | PBKDF2-SHA256 hashing (25,000 rounds, 16-byte salt; see "Accepted risks"); lockout after 5 failures for 15 minutes per account; login limited to 5 attempts per 15 minutes per IP and email; identical error and timing for unknown, locked and wrong-password cases                                                         |
| Stolen or replayed session                        | 15-minute JWT in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie; refresh token rotated on every use and stored only as a hash; reuse of a spent refresh token revokes the whole session family; logout revokes server-side                                                                                                   |
| Cross-site request forgery                        | `SameSite=Lax` cookies plus a double-submit CSRF token bound to the session; login, refresh and logout also reject any `Origin` not in `CORS_ORIGINS`                                                                                                                                                                        |
| Cross-site scripting (stored or reflected)        | All free text is stripped of HTML before it is stored; Markdown is rendered by a small built-in parser that never interprets raw HTML and only allows `http(s)`, `mailto`, `tel` and site-relative links; React escapes output; Content Security Policy headers (see below); API returns JSON only with `default-src 'none'` |
| SQL injection                                     | Prisma parameterised queries only; no string-built SQL; injection payloads are in the security test suite                                                                                                                                                                                                                    |
| Malicious upload (polyglot, script in EXIF, huge) | Type decided by magic bytes, not the extension or header; JPEG, PNG, WebP, AVIF only; 5 MB and 64-megapixel caps; every image is re-encoded by Sharp (metadata removed, scripts cannot survive) and stored under a random name                                                                                               |
| Spam and bot submissions                          | Hidden honeypot, minimum fill time (3 s), 5 enquiries per hour per IP, Zod validation, body size cap (1 MB). A captcha setting exists but **is not wired in yet**                                                                                                                                                            |
| Duplicate or lost enquiries                       | Idempotency keys; the enquiry is saved before any mail is sent; mail failure sets `emailFailed` and the admin can retry                                                                                                                                                                                                      |
| CSV export abuse (formula injection)              | Cells starting with `=`, `+`, `-`, `@` and similar are neutralised in every export                                                                                                                                                                                                                                           |
| Cross-origin data theft                           | CORS allow-list from `CORS_ORIGINS` only; other origins receive no CORS headers                                                                                                                                                                                                                                              |
| Revalidation endpoint abuse                       | `POST /api/revalidate` requires `x-revalidate-secret`, compared in constant time; rejected outright if the secret is unset; accepts only three known tags                                                                                                                                                                    |
| Leaked secret in git or logs                      | Only `.env.example` is committed; the API refuses to start in production with short, placeholder or reused secrets; logs redact cookies, authorization headers, passwords, tokens and email addresses                                                                                                                        |
| Abuse of free-tier limits (denial of service)     | Global limit of 100 requests per minute per IP; static pages are served from Cloudflare's cache regardless of the API; the site renders from bundled fallback copy if the API is down. A determined distributed attack is out of scope for the free tiers                                                                    |
| Vulnerable dependencies                           | Dependabot weekly for npm and GitHub Actions; run `pnpm audit` before each release (see below)                                                                                                                                                                                                                               |
| Insider mistakes (an editor deleting things)      | Two roles: OWNER (everything) and EDITOR (content and enquiries, not settings, users, audit log or delete-by-email); every admin write is in the audit log                                                                                                                                                                   |
| Clickjacking and MIME sniffing                    | `X-Frame-Options: DENY` and CSP `frame-ancestors 'none'`; `X-Content-Type-Options: nosniff`                                                                                                                                                                                                                                  |

## Authentication design

- **Accounts** are created only by the CLI (`pnpm --filter backend admin:create`) or by an OWNER in the panel. No default or shared credentials exist. Passwords need 12 to 128 characters mixing at least two character classes. A password reset is `admin:create --reset-password`, which also revokes every session.
- **Access token:** a signed JWT (HS256, issuer and audience checked) in cookie `ska_at`, valid for `ACCESS_TOKEN_TTL` (15 minutes), carrying the user id, role and session id.
- **Refresh token:** 32 random bytes in cookie `ska_rt`, scoped to path `/api/v1/admin/auth`, valid `REFRESH_TOKEN_TTL_DAYS` (7). Only its SHA-256 is stored. Each refresh issues a new token and revokes the old one; presenting a revoked token revokes the whole family (it means a copy was stolen).
- **Cookies** are `HttpOnly` (except the CSRF cookie, which the UI must read), `SameSite=Lax`, and `Secure` when `COOKIE_SECURE=true`, which production requires. Because the site and API are on different domains, the admin UI reaches the API through a same-origin rewrite so these first-party cookies are actually sent (see [ARCHITECTURE.md](ARCHITECTURE.md), ADR 3).
- **Password hashing** is PBKDF2-SHA256 through WebCrypto, 25,000 rounds with a 16-byte random salt, stored as
  `pbkdf2-sha256$<rounds>$<salt>$<hash>` and compared in constant time. The round count is stored per hash, so it can be
  raised later without resetting passwords (old hashes keep verifying).
- **No 2FA yet.** Time-based one-time passwords were a stretch goal in the brief and are not built; use a long unique password. Listed in [ROADMAP.md](ROADMAP.md).

## CSRF

State-changing admin requests need the `x-csrf-token` header to equal the `ska_csrf` cookie, and the token is an HMAC over the session id with `CSRF_SECRET`, so a token captured from one session is useless in another. Safe methods (GET, HEAD, OPTIONS) are exempt. The public form endpoints are not cookie-authenticated, so CSRF does not apply; they are protected by rate limits, the honeypot and validation instead.

## Rate limits

| Scope                                  | Limit            | Key                  |
| -------------------------------------- | ---------------- | -------------------- |
| Every route                            | 100 per minute   | client IP            |
| `POST /enquiries`, `/careers/interest` | 5 per hour       | client IP            |
| `POST /admin/auth/login`               | 5 per 15 minutes | client IP plus email |

Counters are held in memory: they reset on restart and are not shared between instances (on Cloudflare Workers each
Worker instance counts separately, so a spread-out attacker gets somewhat more attempts; the per-account lockout lives in
the database and is global) . On a Node host one instance is the supported setup; a second would need a shared store. On Workers the client IP is
Cloudflare's `CF-Connecting-IP`, which clients cannot forge. On Node the client IP depends on `TRUST_PROXY`, which is set to the number of proxies in front of the API (the README lists the values). With a count that matches the real chain, a caller's made-up `X-Forwarded-For` entries are ignored. With `true` (refused in production), a caller can choose the IP they are counted under, which is why the account lockout, honeypot and validation exist as IP-independent layers.

## Upload pipeline

1. Only the admin can upload, with CSRF. Single file, 5 MB maximum, multipart limits on fields and parts.
2. The first bytes decide the type (JPEG, PNG, WebP, AVIF). A renamed `.exe` or an HTML file with an image extension gets 415.
3. On Node, sharp decodes it (input capped at 64 megapixels), auto-rotates, **drops all metadata including EXIF and GPS**, and re-encodes to WebP at most 2400 px on the long edge, plus 640 and 1280 px variants and a tiny blur placeholder.
   On Cloudflare Workers (no native code) the file is parsed rather than decoded: dimensions are read from the headers
   (64-megapixel cap), **EXIF, XMP, comments and text chunks are removed** from JPEG, PNG and WebP, and the image is
   stored in its own format without resizing; AVIF is refused (415). The admin panel already rotates, shrinks and
   re-encodes photos in the browser before upload (`frontend/src/lib/admin/image-prep.ts`).
4. It is stored under a random name through the `StorageProvider` (local disk in development; R2 or Cloudinary in production).
5. Alt text is mandatory and stored with the asset.
6. Deleting an asset removes the row and the stored files.

## Headers and Content Security Policy

| Layer  | Where                                      | What                                                                                                                                                                                                                                                                                                 |
| ------ | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API    | `backend/src/plugins/security.ts` (helmet) | CSP `default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`; HSTS (180 days, with subdomains) in production; `Cross-Origin-Resource-Policy: cross-origin` so the site can embed uploaded images; the other helmet defaults. `/docs` gets its own hashed CSP for Swagger UI |
| Site   | `frontend/next.config.ts` `headers()`      | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` disabling camera, microphone and geolocation, and the site Content Security Policy defined in that file                                                         |
| Errors | API error handler                          | Stack traces and internals are returned only when `NODE_ENV=development`                                                                                                                                                                                                                             |

`next.config.ts` is the single place where the site's CSP lives; read it for the exact current directives rather than trusting a copy here. Where inline styles or scripts need an allowance (Next.js, JSON-LD), the reason is documented beside the directive.

## Content Security Policy

The site's policy lives in `frontend/next.config.ts` and is sent as a header on every response. There are two policies. Both share a locked-down base: `default-src 'self'`, `base-uri 'self'`, `object-src 'none'`, `form-action 'self'`, `frame-ancestors 'none'`, `font-src 'self' data:` (fonts are self-hosted by `next/font`), `manifest-src 'self'` and `worker-src 'self' blob:`.

| Policy | Applies to                 | `img-src`                                                                                                                          | `connect-src`                                                        |
| ------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Public | everything except `/admin` | `'self' data: blob:`, the media origin (`NEXT_PUBLIC_MEDIA_URL`, e.g. the R2 bucket), `https://res.cloudinary.com`, the API origin | `'self'` and the API origin (the public forms post straight to it)   |
| Admin  | `/admin/*`                 | same as public                                                                                                                     | `'self'` only (the admin panel uses the same-origin `/api/v1` proxy) |

The API origin comes from `NEXT_PUBLIC_API_URL` at **build** time (see [DEPLOYMENT.md](DEPLOYMENT.md)).

Decisions and trade-offs:

- **`script-src 'self' 'unsafe-inline'`.** This is the one real weakening, and it is deliberate. The App Router emits inline bootstrap and flight-data scripts, and our pages are statically generated (ISR), so there is no per-request render in which to mint a nonce. Allowing inline scripts is what lets the framework work. The compensating controls are that nothing remote is allowed (no third-party script hosts), `object-src 'none'`, no framing, same-origin forms, and that user content is sanitised on the server and rendered as text.
- **JSON-LD is data, not script.** The structured-data blocks are `type="application/ld+json"`, which browsers never execute, so they need no allowance and are not a reason for `unsafe-inline`.
- **`'unsafe-eval'` only in development.** It is added to `script-src` when `NODE_ENV` is not `production` (React and the dev tooling need it); production never has it.
- **Zod runs jitless.** Zod 4 probes `new Function("")` to enable a JIT fast path, which `'unsafe-eval'`-less policies would block and report. `frontend/src/lib/schemas.ts` calls `z.config({ jitless: true })` so validation never needs eval.
- **`style-src 'self' 'unsafe-inline'`.** Next.js and the motion libraries set inline style attributes at runtime.
- **Tests.** `frontend/tests/e2e/security.spec.ts` loads pages and fails on any CSP violation reported in the console, and checks that the admin and public policies differ as described.

## Secrets handling

- Secrets live only as Cloudflare Worker secrets (`wrangler secret put`), and locally in `backend/.env` and `backend/.dev.vars`. `.env` and `.env.*` are git-ignored; only `.env.example` files with placeholder values are committed.
- In production the API refuses to start unless `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET` and `REVALIDATE_SECRET` are at least 32 characters, none is a placeholder from `.env.example`, the two JWT secrets differ, and `COOKIE_SECURE=true`.
- `REVALIDATE_SECRET` is shared between the API and the site; rotate it on both at once.
- Rotating `JWT_*` or `CSRF_SECRET` signs everybody out, which is the desired effect after a suspected leak.
- Do not paste secrets into issues, pull requests or chat. CI uses obvious placeholders.

## Data minimisation, IP hashing and retention

| Data             | Stored                                                                                                                                       | Why                                                |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Enquiry          | name, email, optional phone, message, chosen category, consent-to-acknowledge flag, status, mail-failure flag, user agent, **IP hash**, time | To answer the enquiry and spot abuse               |
| Careers interest | name, email, role of interest, message, optional résumé link, IP hash, time                                                                  | To follow up on interest in working with the brand |
| Admin users      | email, PBKDF2-SHA256 password hash, role, failed-attempt counter, lock time                                                                  | Authentication                                     |
| Sessions         | hashed refresh token, family id, expiry, user agent, IP hash                                                                                 | Rotation and theft detection                       |
| Audit log        | who (id, email), what action, which record, a change summary, time                                                                           | Accountability for admin changes                   |

- **IPs are never stored raw.** They are stored as `sha256(IP_HASH_SALT + IP)`, which lets abuse be correlated without keeping the address. A salted hash of an IPv4 address can still be brute-forced by someone who has the salt and the database, so treat it as pseudonymous personal data, keep the salt secret and do not reuse it elsewhere.
- No analytics or tracking runs unless `NEXT_PUBLIC_ANALYTICS_PROVIDER` is set, and it is off by default. Fonts come through `next/font`, which downloads them at build time and serves them from the site itself, so visitors' browsers make no request to Google Fonts. No third-party scripts are loaded.
- **Retention:** enquiries and careers interests older than `ENQUIRY_RETENTION_MONTHS` (default **24**, range 1 to 120) are deleted by a job that runs once a day (the Worker's cron trigger; inside the process on the Node server), and can be run by hand with `pnpm --filter backend job:retention`. The same job removes expired idempotency records and long-dead refresh tokens, and records the counts in the audit log.
- **Delete by email:** an OWNER can enter an email address in the admin and delete every enquiry and careers interest for it (the privacy request path). The audit log records only the counts, not the address.
- **Export:** the owner can export enquiries and careers interests as CSV, which is also how to answer an access request.

## Dependency auditing

- `.github/dependabot.yml` opens weekly update pull requests for npm and GitHub Actions, with minor and patch updates grouped.
- Run `pnpm audit` before each release and read the result; it needs network access to the registry and its findings should be judged, not blindly "fixed" (many are in dev-only tooling).
- Versions that must not float (Prisma, TypeScript, Playwright) are pinned and explained in [AGENT_HANDOFF.md](AGENT_HANDOFF.md).
- The lockfile is committed and CI installs with `--frozen-lockfile`.

## Accepted risks

- **PBKDF2 with 25,000 rounds instead of Argon2id** (decided with the owner so the API can run on the Cloudflare
  Workers Free plan, which allows 10 ms of CPU per request). Against online guessing nothing changes: the 5-failure
  account lockout and the login rate limit apply as before. The difference only matters if the database were stolen:
  a weak password would then be cheaper to crack offline than with Argon2id. Mitigation: admin passwords must be long
  and unique (16+ characters recommended; 12 is the enforced minimum), there are only one or two admin accounts, and
  the round count can be raised (stored per hash; Workers allow at most 100,000) if the API moves to a paid plan or
  a Node host.
- **Per-instance rate limits on Workers** (see Rate limits).

## What is not covered yet

- No captcha enforcement, no two-factor login, no shared (multi-instance) rate-limit store, no automated alerting. All are low-cost to add later; see [ROADMAP.md](ROADMAP.md).
- No third-party penetration test has been done. The automated security suite (injection, XSS, oversize bodies, MIME spoofing, lockout, CSRF, CORS, token tampering, rate limits, honeypot) is described in [TESTING.md](TESTING.md).
- The privacy policy is a draft awaiting legal review.
