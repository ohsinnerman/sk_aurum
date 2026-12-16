# Architecture

How SK AURUM is put together, how data moves, and why each decision was made. Written for the next developer and for the advisor reviewing the build. Commands are in the [README](../README.md), hosting in [DEPLOYMENT.md](DEPLOYMENT.md), threats in [SECURITY.md](SECURITY.md).

## System overview

Two independently deployable packages in one pnpm monorepo, both running as Cloudflare Workers. The **site** (Next.js via OpenNext) serves the public pages and the admin UI. The **API** (the Fastify application, run on Workers through fastify-lite) owns the data, which lives in Cloudflare D1. They meet in three places: server-side fetches for page content, the browser forms posting enquiries straight to the API, and a same-origin rewrite that carries admin traffic.

```mermaid
flowchart LR
  visitor([Visitor browser])
  owner([Owner browser])

  subgraph Web["Worker sk-aurum-web (OpenNext)"]
    pages["Public pages<br/>static + ISR"]
    admin["/admin UI"]
    reval["POST /api/revalidate"]
    rewrite["Rewrite /api/v1/*"]
  end
  webcache[("R2 page cache<br/>D1 tag cache")]

  subgraph Api["Worker sk-aurum-api"]
    api["Fastify app on fastify-lite<br/>/api/v1"]
    cache[("In-memory LRU<br/>+ rate-limit counters")]
    jobs["Daily retention (cron)"]
  end

  db[("D1<br/>sk-aurum-db")]
  r2[("R2<br/>sk-aurum-media")]
  mail["Resend"]
  fallback[["fallback.json<br/>bundled copy"]]

  visitor -->|"HTML"| pages
  visitor -->|"images"| r2
  visitor -->|"POST /enquiries (CORS)"| api
  pages -.->|"build + ISR fetch (60s)"| api
  pages -.->|"API down: use"| fallback
  pages --- webcache
  owner --> admin
  admin -->|"same-origin /api/v1/*"| rewrite
  rewrite -->|"cookies pass through"| api
  api --> db
  api --> cache
  api -->|"store"| r2
  api -->|"owner notification, acknowledgement"| mail
  api -->|"Publish: POST + x-revalidate-secret"| reval
  jobs --> db
```

| Part     | Where it runs                                                  | Owns                                                                                          |
| -------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Site     | Worker `sk-aurum-web` (`frontend/wrangler.jsonc`)              | Public pages, SEO files, admin UI, revalidate webhook, the `/api/v1/*` rewrite                |
| API      | Worker `sk-aurum-api` (`backend/wrangler.jsonc`); Node locally | Content, categories, items, media, enquiries, careers, admin auth, settings, audit, retention |
| Database | D1 `sk-aurum-db`; a SQLite file locally and in tests           | All persistent data except image bytes                                                        |
| Images   | R2 `sk-aurum-media` in production, local disk in development   | Uploaded photographs and their variants                                                       |
| Mail     | Resend (console mailer in development)                         | Owner notification and optional acknowledgement                                               |

Everything except mail is on one Cloudflare account. Steps are in [DEPLOYMENT.md](DEPLOYMENT.md).

## Repository layout and layering

The API follows **routes (HTTP) to service (business rules) to repository (data)**. No Prisma calls in routes. Every side-effecting dependency (mailer, storage, clock, Prisma client) is injected into `buildApp`, which is why tests can run the real app with in-memory fakes.

```text
backend/src/modules/<feature>/  *.routes.ts  *.service.ts  *.repository.ts  *.schemas.ts  *.test.ts
backend/src/plugins/            db, security (helmet, CORS), rate-limit, error handler, swagger, uploads
backend/src/lib/                mailer/, storage/, password, sanitize, antispam, cache, csv, pagination
```

The frontend keeps brand facts in one file, `frontend/src/lib/config/site.config.ts` (name, phone, email, WhatsApp number, `companySuffix`, navigation). Empty strings mean "not supplied" and hide the UI that would show them, so no placeholder is ever presented as a fact.

## Data flows

### 1. Public pages: build-time fetch, ISR and the fallback

Public pages are static. Server-side fetchers in `frontend/src/lib/api-client.ts` call the API with `revalidate: 60` and cache tags (`content`, `categories`, `openings`). They **never throw**: on a missing `NEXT_PUBLIC_API_URL`, a timeout (4 s), a non-2xx or a malformed body they return the bundled `frontend/src/content/fallback.json`, so the site always builds and always renders.

```mermaid
sequenceDiagram
  participant V as Visitor
  participant S as Site (Next.js Worker)
  participant A as API
  participant F as fallback.json

  Note over S,A: At build time and on each ISR refresh
  S->>A: GET /content, /categories (4 s timeout, tags)
  alt API answers with valid data
    A-->>S: { data }
    S->>S: merge over bundled copy, render page
  else down, slow, 404 or malformed
    S->>F: read bundled copy
    S->>S: render page from fallback
  end
  V->>S: GET /products/electronics
  S-->>V: static HTML (refreshed in the background after 60 s)
```

Consequences worth knowing:

- A key missing from the API is filled from the bundled copy, so a half-edited CMS never blanks a section.
- If the API is unreachable while the site is built, a 4 s timeout makes the build bake in fallback copy. That is safe (the fallback is the same approved copy) and heals itself: the next visit after 60 s regenerates the page, and **Publish** forces it immediately.
- `fallback.json` is **generated**, not hand-written: `pnpm --filter backend fallback:export` writes it from the seed data. Contract tests fail if it drifts from the API shape.

### 2. Publishing: the revalidation webhook

Admin edits are saved immediately in the database and visible through the API, but the public pages show them only after revalidation. The **Publish** button does it at once.

```mermaid
sequenceDiagram
  participant O as Owner (admin UI)
  participant R as Site rewrite /api/v1/*
  participant A as API
  participant D as Database
  participant W as Site /api/revalidate

  O->>R: POST /api/v1/admin/publish (cookies + x-csrf-token)
  R->>A: forwarded
  A->>D: stamp lastPublishedAt
  A->>A: clear the in-memory response cache
  A->>W: POST { tags: [content, categories, openings] }<br/>header x-revalidate-secret
  W->>W: constant-time secret check, tag allow-list
  W->>W: revalidateTag x3 + revalidatePath("/", "layout")
  W-->>A: { revalidated: true }
  A->>D: audit log entry
  A-->>O: { publishedAt, revalidated }
```

If the webhook fails (site down, wrong secret) the API still answers 200 with `revalidated: false` and a short reason, and the pages catch up within 60 s anyway. The secret is never echoed in logs or responses.

### 3. Enquiry: never lose a lead

```mermaid
sequenceDiagram
  participant B as Visitor browser
  participant A as API
  participant D as Database
  participant M as Mailer

  B->>A: POST /api/v1/enquiries<br/>Idempotency-Key, honeypot, startedAt
  A->>A: rate limit 5 per hour per IP
  A->>A: validate with Zod, strip HTML
  alt honeypot filled or submitted in under 3 s
    A-->>B: 201 (same answer as a real one), nothing stored
  else repeated Idempotency-Key within 24 h
    A-->>B: the original 201 (409 if the body differs)
  else real submission
    A->>D: INSERT enquiry (ipHash, never the raw IP)
    A->>M: owner notification (+ acknowledgement if consented)
    Note over A,M: The request waits at most 3 s for mail, then answers anyway and delivery carries on
    alt owner notification fails
      A->>D: flag emailFailed, count the attempt
    end
    A-->>B: 201 received (the lead is safe either way)
  end
  Note over A,D: Admin "retry email" resends failed notifications
```

Why it is built this way:

- **Same 201 for bots.** A bot learns nothing about which check caught it.
- **Idempotency key.** A visitor on a flaky mobile network can retry without creating duplicates; the site sends a fresh UUID per submission.
- **Save first, mail second.** The database row is the source of truth. A mail outage costs a delayed notification, never a lead. The admin inbox shows a failed-mail flag and a retry action, and the owner can export everything as CSV (formula-injection safe).
- **Browser posts directly to the API** (cross-origin, allowed by `CORS_ORIGINS`), so the API sees the visitor's real IP (on Workers, Cloudflare's `CF-Connecting-IP`; on a Node host, `X-Forwarded-For` as configured by `TRUST_PROXY`; see [SECURITY.md](SECURITY.md)).

### 4. Admin authentication: cookies, CSRF and refresh rotation

```mermaid
sequenceDiagram
  participant B as Admin browser
  participant S as Site (same origin)
  participant A as API

  B->>S: POST /api/v1/admin/auth/login
  S->>A: rewrite (Origin header preserved)
  A->>A: origin in CORS_ORIGINS? lockout? PBKDF2 verify
  A-->>B: Set-Cookie ska_at (JWT 15 min, HttpOnly)<br/>ska_rt (refresh, HttpOnly, path /api/v1/admin/auth)<br/>ska_csrf (readable)
  B->>S: PUT /api/v1/admin/content/about.body<br/>cookies + x-csrf-token = ska_csrf
  S->>A: rewrite
  A->>A: verify JWT, then CSRF header == cookie and bound to this session
  A-->>B: 200
  Note over B,A: Access token expires
  B->>S: any call returns 401
  B->>S: POST /api/v1/admin/auth/refresh
  S->>A: rewrite
  A->>A: rotate: old refresh token revoked, new one issued
  A-->>B: new cookies and a fresh CSRF token
  Note over A: A used refresh token presented again revokes the whole token family
```

Five failed logins lock the account for 15 minutes; the response never reveals whether the email exists (an unknown account is verified against a dummy hash so timing does not leak either). Refresh tokens are stored only as hashes.

### 5. Media pipeline

```mermaid
flowchart LR
  pick["Admin picks a photo"] --> prep["Browser: rotate upright, max 2400 px,<br/>re-encode WebP/JPEG"]
  prep --> up["Upload (multipart, max 5 MB)"] --> sniff["Sniff magic bytes<br/>JPEG, PNG, WebP, AVIF only"]
  sniff -->|"anything else"| reject["415 rejected"]
  sniff -->|"Node"| sharp["Sharp: auto-rotate, strip metadata,<br/>WebP, variants 640 / 1280 / 2400 px"]
  sniff -->|"Worker"| lite["Strip EXIF/XMP/text chunks,<br/>read size, keep format (AVIF: 415)"]
  sharp --> store{"StorageProvider"}
  lite --> store
  store -->|"development"| local["Local disk /uploads"]
  store -->|"production"| cloud["R2 sk-aurum-media"]
  store --> row["MediaAsset row: url, alt (required),<br/>size, blurDataUrl"]
  row --> gallery["Attached to a category or item<br/>sortOrder, first image = cover"]
```

On Node, re-encoding through Sharp means nothing the uploader embedded survives; on Workers, the metadata segments are removed and the browser has already re-encoded the image. Filenames are always randomised. Alt text is required by the API, not just by the UI, so every image on the site has a description.

## Decision records

Short ADRs: context, decision, consequence. Status is "accepted" unless noted.

### ADR 1: Fastify for the API

- **Context.** The brief asks for a schema-first Node API with OpenAPI, validation and rate limiting, deployed separately from the site.
- **Decision.** Fastify 5 with `fastify-type-provider-zod`.
- **Why.** One Zod schema per route gives request validation, response serialisation, TypeScript types and the OpenAPI document, so they cannot drift. The plugin ecosystem covers helmet, CORS, cookies, multipart and rate limiting. It is small and fast on a free-tier CPU.
- **Consequence.** Express-style middleware recipes do not apply. The in-memory rate limiter is per instance (on Workers, per isolate; see ADR 10). Fastify cannot run on Workers as is (ADR 10).

### ADR 2: Prisma 7 with driver adapters, SQLite engine

- **Context.** Typed database access with real, reviewed migrations, the same in production (D1) and locally.
- **Decision.** Prisma 7 pinned to 7.10.1, generator `prisma-client` with two outputs (`prisma` for Node, `prisma-workers` with `runtime = "workerd"` for the Worker), `provider = "sqlite"`, and driver adapters at runtime: `@prisma/adapter-d1` in the Worker, `@prisma/adapter-better-sqlite3` in Node. Migrations are plain SQL files in `backend/migrations` (the D1 format), written by `db:diff` from the schema and applied by wrangler in production and by `src/db/migrate.ts` locally, both recording them in `d1_migrations`.
- **Why.** One schema, one migration history, one SQL dialect everywhere; no database server for development or CI.
- **Consequence.** The generated clients live in `backend/src/generated` (gitignored) and are created by `postinstall`. Migrations have no automatic down step; see the rollback notes in [DEPLOYMENT.md](DEPLOYMENT.md). SQLite stores enums and JSON as text and booleans as 0/1, which only matters for raw SQL.

### ADR 3: A same-origin rewrite proxy for admin cookies

- **Context.** Admin sessions use `SameSite=Lax` cookies. The site and the API are on different sites (two `workers.dev` addresses, or `www.` and `api.` of a domain on different registrable domains), and browsers do not send Lax cookies on cross-site `fetch` calls, so a direct call from the admin UI to the API would be unauthenticated. `SameSite=None` would work but widens CSRF exposure and is blocked by some browsers' tracking protection.
- **Decision.** `next.config.ts` rewrites `/api/v1/*` to the API (`API_URL`, falling back to `NEXT_PUBLIC_API_URL`). The admin UI only ever calls its own origin, so the cookies are first-party.
- **Consequences.** (1) The API's `CORS_ORIGINS` must contain the exact site origin, because the login endpoints reject any other `Origin`. (2) `REVALIDATE_SECRET` must match on both sides. (3) Admin requests reach the API through the site Worker, so the API counts them under the site Worker's address rather than the admin's (the per-account login lockout still applies). (4) Each admin request is two Worker invocations. The public forms still post directly to the API.

### ADR 4: The seed is the single source of site copy; `fallback.json` is generated

- **Context.** The approved copy has to exist in the database (so the owner can edit it) and in the frontend (so the site works when the API is down). Two hand-maintained copies would drift.
- **Decision.** `backend/prisma/seed-data.ts` is canonical. `pnpm --filter backend fallback:export` generates `frontend/src/content/fallback.json`. A contract test fails if the committed file differs from what the seed would produce.
- **Consequence.** Editing copy in code means editing the seed and regenerating. Editing copy in production means using the admin panel (the seed never overwrites admin edits unless `SEED_OVERWRITE=true`).

### ADR 5: The white theme amendment

- **Context.** The original brief described a black-and-gold dark site. The client then required white as the primary colour (Amendment 1 at the top of the brief).
- **Decision.** Every section, including hero, menu overlay, preloader and footer, sits on `paper-50` (white) or `paper-100` (warm ivory). Black is used only for text and hairlines. Gold is the accent for lines, fills and icons; **gold text uses deep gold only** (`gold-700` or darker) because bright gold is 2.1:1 on white. The admin panel follows the same theme.
- **Why.** The requirement is the client's. The editorial, jewellery-catalogue look gives gold the scarcity that makes it feel premium.
- **Consequence.** Contrast is guarded by a unit test over the token pairs (`frontend/src/styles/contrast.test.ts`). The full system is in [DESIGN.md](../DESIGN.md).

### ADR 6: GSAP, Motion and Lenis, each with one job

- **Context.** The brief asks for a motion-rich showpiece that also respects `prefers-reduced-motion`.
- **Decision.** GSAP + ScrollTrigger for scroll-driven choreography and text reveals; Motion for component-level UI transitions (menu, lightbox, hover); Lenis for smooth scrolling. One easing family everywhere.
- **Consequence.** Three libraries to keep updated, but no library is forced to do something it is bad at. Every motion component has a reduced-motion path that leaves content complete and readable, and animations only ever add to content that is already in the HTML.

### ADR 7: No Storybook; a dev demo route instead

- **Context.** The brief asked for a story or a documented demo for each component.
- **Decision.** A hidden `/components` route (`frontend/src/app/(dev)/components`) renders each component in its states. It returns 404 in production unless `NEXT_PUBLIC_ENABLE_DEMO=true`.
- **Why.** Storybook adds a large dependency tree, its own build and CI job and a second Webpack/Vite pipeline for a one-developer, one-client project. The demo route uses the real app's fonts, tokens and providers, so it cannot disagree with production.
- **Consequence.** No isolated per-component docs site and no Storybook visual-regression tooling. Revisit if the component library grows or more developers join.

### ADR 8: Cloudflare free tier for everything (supersedes Vercel, Render, Neon, Cloudinary)

- **Context.** Budget from the brief: domain ₹700 to ₹1,500 per year, hosting ₹1,500 to ₹3,500 per year. Vercel's Hobby plan is for non-commercial use, free web services elsewhere sleep when idle, and the employer asked for D1.
- **Decision.** Site and API as Cloudflare Workers, data in D1, photos in R2, all on the Workers Free plan; Resend for mail.
- **Consequences, honestly.** No sleeping servers and no cold database, but a 10 ms CPU limit per request (ADR 10) and free quotas that can change. The upgrade path is the $5 Workers Paid plan, with no code changes.

### ADR 9: Phase 2 e-commerce is designed for, not built

`ProductItem` carries a nullable, unused `priceInPaise`; module folders for customers, cart, orders, payments and shipping are reserved by convention only. Customer accounts will be a model separate from `AdminUser`. See [ROADMAP.md](ROADMAP.md).

### ADR 10: The API on Workers: fastify-lite, PBKDF2, browser-side image resizing

- **Context.** The API should run on the Workers Free plan. Workers forbid runtime code generation (`new Function`), which Fastify's router and serialisers use; native modules (sharp, Argon2) do not load; each request may use 10 ms of CPU.
- **Decision.** Keep the Fastify application unchanged and bundle it with `backend/cloudflare/lite`, an eval-free implementation of the Fastify API surface the app uses, aliased in `wrangler.jsonc`. The whole test suite also runs against it (`test:lite`). Passwords use PBKDF2-SHA256 (WebCrypto, 25,000 rounds), accepted by the owner. On Workers, uploads are cleaned (metadata stripped) but not resized; the admin UI resizes and re-encodes in the browser first. The app is built during isolate start-up so its CPU does not count against requests.
- **Consequence.** fastify-lite must follow any Fastify feature the app starts using (the lite suite catches gaps). Rate limits are per isolate. Accepted risks are listed in [SECURITY.md](SECURITY.md).

### ADR 11: D1 without transactions

- **Context.** Prisma's D1 adapter runs `$transaction` calls (batch and interactive) as separate statements: no atomicity, no rollback.
- **Decision.** No code relies on `$transaction`. Each multi-step write is made safe on its own: a race is decided by one conditional statement (refresh-token rotation claims the old token with `UPDATE ... WHERE revokedAt IS NULL`), or the first step is undone if a later one fails (an enquiry is deleted again if its idempotency key is taken; an uploaded asset is deleted if attaching it to a gallery fails). Independent statements (list + count, reorders, retention deletes) simply run in parallel. Case-insensitive matching uses SQLite's `LIKE` and `lower()`.
- **Consequence.** New code must follow the same rules; `backend/README.md` explains them. The tests run on SQLite without transactions too, so the compensating paths are exercised (including the concurrent duplicate-enquiry test).

## Cross-cutting concerns

| Concern       | Approach                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Configuration | `backend/src/config/env.ts` validates every variable with Zod and **fails fast** with a readable list; production adds strict secret checks |
| Errors        | One envelope `{ error: { code, message, details?, requestId } }`; internals are exposed only in development                                 |
| Logging       | Pino, structured, request id on every line, secrets and PII redacted                                                                        |
| Caching       | API: LRU + ETag + `Cache-Control` on public GETs, cleared on admin writes. Site: ISR 60 s plus tag revalidation                             |
| Privacy       | IPs hashed with a salt; enquiries older than 24 months (configurable) deleted by a daily job; delete-by-email in the admin                  |
| Observability | `/api/v1/health` (liveness) and `/api/v1/health/ready` (checks the database) for the host's health check                                    |
| Accessibility | WCAG 2.2 AA target, axe in e2e, keyboard-complete menu and forms, reduced-motion path for every animation                                   |
