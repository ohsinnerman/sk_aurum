# Architecture

How SK AURUM is put together, how data moves, and why each decision was made. Written for the next developer and for the advisor reviewing the build. Commands are in the [README](../README.md), hosting in [DEPLOYMENT.md](DEPLOYMENT.md), threats in [SECURITY.md](SECURITY.md).

## System overview

Two independently deployable packages in one pnpm monorepo. The **site** (Next.js, hosted on Vercel) serves the public pages and the admin UI. The **API** (Fastify, a Docker service) owns the data. They meet in three places: server-side fetches for page content, the browser forms posting enquiries straight to the API, and a same-origin rewrite that carries admin traffic.

```mermaid
flowchart LR
  visitor([Visitor browser])
  owner([Owner browser])

  subgraph Vercel["Vercel: frontend"]
    pages["Public pages<br/>static + ISR"]
    admin["/admin UI"]
    reval["POST /api/revalidate"]
    rewrite["Rewrite /api/v1/*"]
  end

  subgraph Render["Render: API (Docker)"]
    api["Fastify API<br/>/api/v1, /docs"]
    cache[("In-memory LRU<br/>+ rate-limit counters")]
    jobs["Daily retention job"]
  end

  db[("PostgreSQL<br/>Neon")]
  cloud[("Cloudinary<br/>images")]
  mail["Resend / SMTP"]
  fallback[["fallback.json<br/>bundled copy"]]

  visitor -->|"HTML, images"| pages
  visitor -->|"POST /enquiries (CORS)"| api
  pages -.->|"build + ISR fetch (60s)"| api
  pages -.->|"API down: use"| fallback
  owner --> admin
  admin -->|"same-origin /api/v1/*"| rewrite
  rewrite -->|"cookies pass through"| api
  api --> db
  api --> cache
  api -->|"store, serve"| cloud
  api -->|"owner notification, acknowledgement"| mail
  api -->|"Publish: POST + x-revalidate-secret"| reval
  jobs --> db
```

| Part     | Where it runs                                       | Owns                                                                                          |
| -------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Site     | Vercel (project root `frontend`)                    | Public pages, SEO files, admin UI, revalidate webhook, the `/api/v1/*` rewrite                |
| API      | Render, Docker (`backend/Dockerfile`)               | Content, categories, items, media, enquiries, careers, admin auth, settings, audit, retention |
| Database | Neon PostgreSQL (any PostgreSQL 16)                 | All persistent data except image bytes                                                        |
| Images   | Cloudinary in production, local disk in development | Uploaded photographs and their variants                                                       |
| Mail     | Resend or SMTP                                      | Owner notification and optional acknowledgement                                               |

The brief allows other hosts (Railway, Fly.io); nothing in the code is Render-specific except `render.yaml`.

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
  participant S as Site (Next.js, Vercel)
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
- On a free Render plan the API may be asleep when Vercel builds. With a 4 s timeout the build then bakes in fallback copy. That is safe (the fallback is the same approved copy) and heals itself: the next visit after 60 s regenerates the page, and **Publish** forces it immediately.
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
- **Browser posts directly to the API** (cross-origin, allowed by `CORS_ORIGINS`), so the API sees the visitor's real IP via the proxy's `X-Forwarded-For` (see `TRUST_PROXY` in [DEPLOYMENT.md](DEPLOYMENT.md)).

### 4. Admin authentication: cookies, CSRF and refresh rotation

```mermaid
sequenceDiagram
  participant B as Admin browser
  participant S as Site (same origin)
  participant A as API

  B->>S: POST /api/v1/admin/auth/login
  S->>A: rewrite (Origin header preserved)
  A->>A: origin in CORS_ORIGINS? lockout? Argon2id verify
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
  up["Admin uploads a file<br/>(multipart, max 5 MB)"] --> sniff["Sniff magic bytes<br/>JPEG, PNG, WebP, AVIF only"]
  sniff -->|"anything else"| reject["415 rejected"]
  sniff --> sharp["Sharp: auto-rotate, strip EXIF/metadata,<br/>re-encode to WebP, cap 2400 px"]
  sharp --> variants["Variants 640 / 1280 / 2400 px<br/>+ blur placeholder"]
  variants --> store{"StorageProvider"}
  store -->|"development"| local["Local disk /uploads"]
  store -->|"production"| cloud["Cloudinary"]
  store --> row["MediaAsset row: url, alt (required),<br/>size, blurDataUrl"]
  row --> gallery["Attached to a category or item<br/>sortOrder, first image = cover"]
```

Re-encoding through Sharp means nothing the uploader embedded (scripts in metadata, polyglot files) survives, and filenames are randomised. Alt text is required by the API, not just by the UI, so every image on the site has a description.

## Decision records

Short ADRs: context, decision, consequence. Status is "accepted" unless noted.

### ADR 1: Fastify for the API

- **Context.** The brief asks for a schema-first Node API with OpenAPI, validation and rate limiting, deployed separately from the site.
- **Decision.** Fastify 5 with `fastify-type-provider-zod`.
- **Why.** One Zod schema per route gives request validation, response serialisation, TypeScript types and the OpenAPI document, so they cannot drift. The plugin ecosystem covers helmet, CORS, cookies, multipart and rate limiting. It is small and fast on a free-tier CPU.
- **Consequence.** Express-style middleware recipes do not apply. The in-memory rate limiter is per instance (fine for one instance; a second instance would need Redis).

### ADR 2: Prisma 7 with `@prisma/adapter-pg`

- **Context.** Typed PostgreSQL access with real migrations.
- **Decision.** Prisma 7 pinned to 7.10.1 (npm `latest` is an 8.0 release candidate), generator `prisma-client` with an output path, the connection URL in `prisma.config.ts`, and the `pg` driver adapter at runtime.
- **Why.** Prisma 7 no longer reads `.env` or embeds a query engine binary, which suits Docker and Neon. Migrations are SQL files reviewed in git.
- **Consequence.** The generated client lives in `backend/src/generated/prisma` (gitignored) and is created by `postinstall`, so install order matters in Docker (the schema is copied before `pnpm install`). Prisma migrations have no automatic down step; see the rollback notes in [DEPLOYMENT.md](DEPLOYMENT.md).

### ADR 3: A same-origin rewrite proxy for admin cookies

- **Context.** Admin sessions use `SameSite=Lax` cookies. The site (Vercel) and the API (Render) are on different registrable domains, and browsers do not send Lax cookies on cross-site `fetch` calls, so a direct call from the admin UI to the API would be unauthenticated. `SameSite=None` would work but widens CSRF exposure and is blocked by some browsers' tracking protection.
- **Decision.** `next.config.ts` rewrites `/api/v1/*` to the API (`API_URL`, falling back to `NEXT_PUBLIC_API_URL`). The admin UI only ever calls its own origin, so the cookies are first-party.
- **Consequences.** (1) The API's `CORS_ORIGINS` must contain the exact site origin, because the login endpoints reject any other `Origin`. (2) `REVALIDATE_SECRET` must match on both sides. (3) The API sees Vercel's forwarding rather than the browser directly, which is why `TRUST_PROXY` needs thought (see [SECURITY.md](SECURITY.md)). (4) Admin traffic costs a little Vercel bandwidth. The public forms still post directly to the API.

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

### ADR 8: Render, Neon and Cloudinary on free tiers

- **Context.** Budget from the brief: domain ₹700 to ₹1,500 per year, hosting ₹1,500 to ₹3,500 per year.
- **Decision.** Vercel for the site, Render (Docker) for the API, Neon for PostgreSQL, Cloudinary for images, Resend for mail, all on free plans to start.
- **Consequences, honestly.** Free web services sleep when idle and cold-start slowly; Render's free tier has no persistent disk (hence Cloudinary); free database and image quotas are limited and change over time; Vercel's Hobby plan is for non-commercial use, so check its terms against the client's business. Details and the upgrade path are in [DEPLOYMENT.md](DEPLOYMENT.md).

### ADR 9: Phase 2 e-commerce is designed for, not built

`ProductItem` carries a nullable, unused `priceInPaise`; module folders for customers, cart, orders, payments and shipping are reserved by convention only. Customer accounts will be a model separate from `AdminUser`. See [ROADMAP.md](ROADMAP.md).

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
