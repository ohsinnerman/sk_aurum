# SK AURUM

Brand website and API for **SK AURUM**, an emerging Indian consumer products brand: _Premium Quality. Affordable Prices._

The site is an all-white, editorial brand showcase (black only for text and hairlines, gold as a sparing accent) with eight public pages, six product categories, four enquiry channels (call, email, WhatsApp, contact form) and a small admin panel so the owner can edit text and product photographs without a developer. The API is a separate service.

> **Placeholders.** The logo in `frontend/public/brand/` is a **temporary SVG monogram**, not the final logo, and product imagery is generated on-brand plates until real photographs are supplied. The domain is **not decided**: nothing in the code hard-codes one. What the client still has to provide is listed in [docs/CLIENT_ASSETS_NEEDED.md](docs/CLIENT_ASSETS_NEEDED.md).

Screenshots are not captured yet. Add them under `docs/img/` and link them here:

- Screenshot placeholder: home page hero.
- Screenshot placeholder: a category page with its gallery.
- Screenshot placeholder: contact page with the form.
- Screenshot placeholder: admin content editor.

## Stack

| Layer    | Choice                                                                           | Why                                                                        |
| -------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Site     | Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4             | Static pages with ISR: fast, cheap to host, SEO friendly                   |
| Motion   | GSAP (scroll choreography), Motion (UI transitions), Lenis (smooth scroll)       | Each tool where it is strongest; every animation has a reduced-motion path |
| Admin UI | Same Next.js app under `/admin`, TanStack Query, React Hook Form, Zod            | One deploy, light theme, mobile usable                                     |
| API      | Fastify 5 (Node) / fastify-lite on a Cloudflare Worker, Zod schemas, OpenAPI     | Schema-first: validation, types and docs come from one definition          |
| Database | Cloudflare D1 (SQLite), Prisma 7 with `@prisma/adapter-d1` (SQLite file locally) | Serverless, free tier fits; same engine locally and in production          |
| Auth     | PBKDF2-SHA256, JWT access cookie, rotating refresh cookie, double-submit CSRF    | Admin only; no customer accounts in phase 1                                |
| Media    | Sharp (Node) or browser-side resize (Workers), EXIF stripped; R2 storage         | Safe uploads; photos served from Cloudflare R2                             |
| Mail     | Console (dev), Resend or SMTP via Nodemailer                                     | Behind a `Mailer` interface; a mail failure never loses an enquiry         |
| Tests    | Vitest, Playwright, axe, Lighthouse CI                                           | See [docs/TESTING.md](docs/TESTING.md)                                     |
| Monorepo | pnpm workspaces (`frontend`, `backend`), Node 22                                 | One repo, two independently deployable packages                            |

## Quick start

Needs **Node 22** (see `.nvmrc`) and **pnpm 10** (the exact version is pinned in `package.json`). No database server: locally the API uses a SQLite file (`backend/data/dev.db`), the same engine as Cloudflare D1.

```bash
# 1. Install and create your local env files (the example values work as they are for development)
pnpm install && cp backend/.env.example backend/.env && cp frontend/.env.example frontend/.env.local

# 2. Create the local database, load the approved copy and the six categories
pnpm --filter backend db:migrate && pnpm --filter backend db:seed

# 3. Run the site (http://localhost:3000) and the API (http://localhost:4000)
pnpm dev
```

To run the API exactly as it runs on Cloudflare (Worker + local D1) instead: `pnpm --filter backend d1:migrate:local`, `pnpm --filter backend d1:seed --local`, then `pnpm --filter backend cf:dev` (port 8787, settings in `backend/.dev.vars`).

Then open <http://localhost:3000>. The API's interactive docs are at <http://localhost:4000/docs>. If the API is unreachable the site still renders, from the copy bundled in `frontend/src/content/fallback.json`.

### Sharing your local copy (ngrok, phone on the same Wi-Fi)

`pnpm dev` only serves its scripts to `localhost` and to ngrok / Cloudflare quick-tunnel domains. For any other host (for example your laptop's LAN IP, to open the site on a phone), add it to `DEV_ALLOWED_ORIGINS` in `frontend/.env.local` and restart. For showing the site to someone, a production build is faster and has no such limit: `pnpm --filter frontend build && pnpm --filter frontend start`.

### Create the admin account (first run)

There are **no default credentials**. Create the owner account once:

```bash
pnpm --filter backend admin:create     # prompts for an email and a password of at least 12 characters
```

Then sign in at <http://localhost:3000/admin/login>. For scripts and CI, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the environment instead of being prompted. `--reset-password` replaces the password of an existing account and signs out its sessions. How the owner uses the panel: [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md).

## Environment variables

Real secrets are never committed: only the `.env.example` files are. Generate secrets with `openssl rand -hex 32`. The API refuses to start in production with short, placeholder or reused secrets.

### Frontend (`frontend/.env.local`)

| Variable                         | Required    | Default / example       | Purpose                                                                                                         |
| -------------------------------- | ----------- | ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`           | production  | `http://localhost:3000` | Public origin of the site (canonical URLs, sitemap, robots, Open Graph). Never hard-code a domain               |
| `NEXT_PUBLIC_API_URL`            | recommended | `http://localhost:4000` | API origin. Used by the browser forms and by server-side fetches. Unset: the site renders bundled fallback copy |
| `API_URL`                        | no          | `NEXT_PUBLIC_API_URL`   | Server-only API origin for the `/api/v1/*` rewrite that carries the admin cookies                               |
| `REVALIDATE_SECRET`              | production  | none                    | Shared secret for `POST /api/revalidate`. Must equal the backend value. Unset: the endpoint rejects everything  |
| `NEXT_PUBLIC_ANALYTICS_PROVIDER` | no          | `off`                   | `off`, `vercel` or `plausible`. Off by default                                                                  |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN`   | no          | empty                   | Only used when the provider is `plausible`                                                                      |
| `NEXT_PUBLIC_ENABLE_DEMO`        | no          | unset                   | `true` exposes the component demo route (`/components`) in production builds                                    |

### Backend (`backend/.env`)

| Variable                                                               | Required         | Default                                      | Purpose                                                                                                                                                              |
| ---------------------------------------------------------------------- | ---------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                                             | no               | `development`                                | `production` turns on the strict secret checks and HSTS                                                                                                              |
| `PORT`, `HOST`                                                         | no               | `4000`, `0.0.0.0`                            | Listen address                                                                                                                                                       |
| `LOG_LEVEL`                                                            | no               | `info`                                       | `fatal` to `trace`, or `silent`                                                                                                                                      |
| `TRUST_PROXY`                                                          | no               | `false`                                      | Node server only: number of trusted proxy hops so the real client IP is used. `true` is refused in production. The Cloudflare Worker uses `CF-Connecting-IP` instead |
| `DATABASE_URL`                                                         | no               | `file:./data/dev.db`                         | Local SQLite file (Node server and CLIs). The Worker uses its D1 binding `DB` instead                                                                                |
| `DATABASE_URL_TEST`                                                    | no               | a file in the temp folder                    | SQLite file used by the test suite (recreated on every run)                                                                                                          |
| `CORS_ORIGINS`                                                         | production       | `http://localhost:3000`                      | Comma-separated exact site origins allowed to call the API with cookies                                                                                              |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`                              | yes              | none                                         | Token signing. At least 32 characters in production and different from each other                                                                                    |
| `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL_DAYS`                           | no               | `15m`, `7`                                   | Session lifetimes                                                                                                                                                    |
| `COOKIE_SECURE`                                                        | production       | `false`                                      | Must be `true` in production                                                                                                                                         |
| `CSRF_SECRET`                                                          | yes              | none                                         | CSRF token signing, at least 32 characters in production                                                                                                             |
| `IP_HASH_SALT`                                                         | yes              | none                                         | Salt for hashing client IPs. Raw IPs are never stored                                                                                                                |
| `MAIL_PROVIDER`                                                        | no               | `console`                                    | `console` (prints), `resend` or `smtp`                                                                                                                               |
| `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`   | per provider     | `587` for the port                           | Credentials for the chosen provider                                                                                                                                  |
| `MAIL_FROM`                                                            | with resend/smtp | none                                         | Sender address                                                                                                                                                       |
| `OWNER_NOTIFY_EMAIL`                                                   | no               | the client email from the brief              | Who is notified of new enquiries                                                                                                                                     |
| `STORAGE_PROVIDER`                                                     | no               | `local`                                      | `local` or `cloudinary` (use `cloudinary` in production)                                                                                                             |
| `UPLOAD_DIR`, `PUBLIC_UPLOAD_BASE_URL`                                 | local only       | `./uploads`, `http://localhost:4000/uploads` | Where local uploads live and the URL that serves them                                                                                                                |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | cloudinary       | none                                         | Cloudinary credentials                                                                                                                                               |
| `FRONTEND_REVALIDATE_URL`                                              | production       | `http://localhost:3000/api/revalidate`       | Where "Publish" tells the site to refresh                                                                                                                            |
| `REVALIDATE_SECRET`                                                    | yes              | none                                         | Must equal the frontend value                                                                                                                                        |
| `ENQUIRY_RETENTION_MONTHS`                                             | no               | `24`                                         | Enquiries and careers interests older than this are deleted daily                                                                                                    |
| `RATE_LIMIT_GLOBAL_MAX`                                                | no               | `100`                                        | Requests per minute per IP across the API. Leave at 100 in production; the admin browser tests raise it                                                              |
| `CAPTCHA_PROVIDER`, `CAPTCHA_SECRET`                                   | no               | `off`                                        | `off`, `turnstile` or `hcaptcha`, with its secret (**reserved: the setting is validated but no captcha check is wired in yet**)                                      |

Every variable is explained in comments inside [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example).

## Scripts

Run from the repository root.

| Command                                 | What it does                                                                                   |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `pnpm dev`                              | Site on :3000 and API on :4000, together                                                       |
| `pnpm build`                            | Builds both packages                                                                           |
| `pnpm lint` / `pnpm typecheck`          | ESLint and `tsc --noEmit` in both packages                                                     |
| `pnpm test`                             | Unit and integration tests in both packages                                                    |
| `pnpm format` / `pnpm format:check`     | Prettier write / check                                                                         |
| `pnpm --filter backend db:migrate`      | Apply `backend/migrations/*.sql` to the local SQLite file                                      |
| `pnpm --filter backend db:diff <name>`  | After editing `schema.prisma`: write the next migration file                                   |
| `pnpm --filter backend d1:migrate`      | Apply migrations to the deployed D1 database (`d1:migrate:local` for `wrangler dev`)           |
| `pnpm --filter backend d1:seed`         | Starter content into D1 (`d1:admin`, `d1:admin:reset` for the owner login; `--local` option)   |
| `pnpm --filter backend db:seed`         | Load the approved copy and six categories. Never overwrites edits unless `SEED_OVERWRITE=true` |
| `pnpm --filter backend test:lite`       | The backend suite against fastify-lite, the core the API Worker runs on                        |
| `pnpm --filter backend admin:create`    | Create the first OWNER account                                                                 |
| `pnpm --filter backend job:retention`   | Run the data-retention job once (it also runs daily inside the server)                         |
| `pnpm --filter backend test:coverage`   | Backend tests with coverage thresholds                                                         |
| `pnpm --filter backend openapi:export`  | Rewrite `backend/openapi.json` from the code                                                   |
| `pnpm --filter backend fallback:export` | Regenerate `frontend/src/content/fallback.json` from the seed copy                             |
| `node scripts/openapi-to-md.mjs`        | Regenerate [docs/API.md](docs/API.md) from `backend/openapi.json`                              |
| `pnpm --filter frontend test:e2e`       | Public-site Playwright suite (see [docs/TESTING.md](docs/TESTING.md))                          |
| `scripts/smoke.sh`                      | Post-deploy smoke test: `SITE_URL=... API_URL=... scripts/smoke.sh`                            |

## Project structure

```text
sk_aurum/
  frontend/              Next.js site and admin UI (Cloudflare Worker via OpenNext)
    src/app/             (site)/ public pages, admin/ panel, api/revalidate, sitemap, robots, OG image
    src/components/      layout, motion, sections, admin
    src/content/         fallback.json (generated from the seed copy)
    src/lib/             API client, config (site.config.ts), SEO, schemas
    tests/e2e/           Playwright specs
  backend/               Fastify API (Cloudflare Worker with D1; Node server locally)
    src/modules/         one folder per feature: routes, service, repository, schemas, tests
    src/plugins/         security, rate limit, errors, swagger, db
    prisma/              schema, seed and the approved copy
    migrations/          SQL migrations (D1 format, also applied to the local SQLite file)
    cloudflare/          the API Worker entry and fastify-lite
    tests/               contract and security suites
  docs/                  architecture, API, deployment, security, testing, admin guide, roadmap
  scripts/               smoke.sh, openapi-to-md.mjs
  DESIGN.md              the design system (white theme)
```

## Documentation

| Document                                                                       | For                                                                      |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                                   | How the pieces fit, data flows, and why each decision was made           |
| [docs/API.md](docs/API.md)                                                     | Every endpoint (generated), plus the live `/docs` page on the API        |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)                                       | Cloudflare (Free plan): Workers, D1, R2, backups, rollback, manual steps |
| [docs/SECURITY.md](docs/SECURITY.md)                                           | Threat model, controls, privacy and retention                            |
| [docs/TESTING.md](docs/TESTING.md)                                             | Every test suite and how to run it                                       |
| [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md)                                     | Plain-language guide for the owner                                       |
| [docs/CLIENT_ASSETS_NEEDED.md](docs/CLIENT_ASSETS_NEEDED.md)                   | What the client still has to supply, and the legal-review flags          |
| [docs/ROADMAP.md](docs/ROADMAP.md)                                             | Phase 2 (e-commerce) and near-term items                                 |
| [DESIGN.md](DESIGN.md), [docs/DESIGN_PRINCIPLES.md](docs/DESIGN_PRINCIPLES.md) | The design system and its reasoning                                      |
| [CONTRIBUTING.md](CONTRIBUTING.md)                                             | Branching, commits, pull request checklist                               |

## Status and licence

Version 0.1.0. The privacy policy text is a **draft only, to be reviewed by a qualified lawyer, including alignment with India's Digital Personal Data Protection Act, 2023**. The company is not yet incorporated, so the site says "SK AURUM" without "Private Limited" until the `companySuffix` setting is filled in.

Proprietary: all rights reserved (see [LICENSE](LICENSE); final licence terms are pending client confirmation).
