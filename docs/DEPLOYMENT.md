# Deployment

How to put SK AURUM on the internet: the site on **Vercel**, the API on **Render** (Docker) with **Neon** PostgreSQL, images on **Cloudinary**, mail through **Resend**. Everything below can be done on free plans to start. The list of things a human must do (accounts, secrets, DNS) is in [Manual steps](#manual-steps).

> **Not done yet, on purpose.** No domain is bought or verified (skaurum.com, .in and .co.in are unchecked), so nothing here hard-codes one. Until a domain is attached, the site lives at its `*.vercel.app` address and every `<site>` below means that origin. Anything marked **unverified** is documented from the hosts' public behaviour and was not exercised in this build environment (no Docker daemon, no accounts).

> **Cloudflare (recommended for commercial use):** see [DEPLOYMENT_CLOUDFLARE.md](DEPLOYMENT_CLOUDFLARE.md). This page describes the alternative Vercel + Render setup (Vercel Hobby does not allow commercial use; use Vercel Pro).

## Architecture in one paragraph

Two deployables. The site on Vercel builds from `frontend/`; the API on Render builds `backend/Dockerfile` from the repository root. They are tied together by four settings that must agree, shown in the diagram and the checklist below.

```mermaid
flowchart LR
  subgraph Vercel
    S["Site<br/>NEXT_PUBLIC_SITE_URL<br/>NEXT_PUBLIC_API_URL<br/>API_URL<br/>REVALIDATE_SECRET"]
  end
  subgraph Render
    A["API<br/>CORS_ORIGINS<br/>FRONTEND_REVALIDATE_URL<br/>REVALIDATE_SECRET<br/>TRUST_PROXY"]
  end
  S -- "NEXT_PUBLIC_API_URL / API_URL = API origin" --> A
  A -- "CORS_ORIGINS = exact site origin" --> S
  A -- "FRONTEND_REVALIDATE_URL = site /api/revalidate" --> S
  S -. "same REVALIDATE_SECRET on both" .- A
```

## What it costs and what the free tiers really mean

Budget from the brief: domain **₹700 to ₹1,500 per year**, hosting **₹1,500 to ₹3,500 per year**. The plan below starts at ₹0 for hosting and adds the domain only. Free tiers have real limits; know them before launch.

| Service      | Plan to start    | What to expect (check each provider's current pricing page; limits change)                                                                                                                                                                                                                                                                                     |
| ------------ | ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vercel       | Hobby (free)     | Static + ISR hosting is well within limits for a brand site. **Vercel's Hobby plan is intended for personal, non-commercial use**; a business website may need the paid Pro plan. Confirm against Vercel's terms before launch (unverified).                                                                                                                   |
| Render (API) | Free web service | **Sleeps after a period without traffic and cold-starts on the next request, which can take tens of seconds.** The first visitor after a quiet spell sees fallback copy on cached pages and a slow first form submission. **No persistent disk**, so uploaded files must go to Cloudinary. A paid always-on instance costs more than the whole hosting budget. |
| Neon         | Free             | Serverless PostgreSQL that **suspends when idle and wakes on the next query** (a short extra delay on the first request). Small storage allowance and limited point-in-time-restore window on the free plan.                                                                                                                                                   |
| Cloudinary   | Free             | Storage, bandwidth and transformation credits are capped monthly. A small catalogue of optimised photographs is far below typical caps.                                                                                                                                                                                                                        |
| Resend       | Free             | Small daily and monthly send caps, and you must verify a sending domain, which needs a domain you control. An SMTP account (for example the client's own mail provider) is the alternative.                                                                                                                                                                    |
| Domain       | Paid             | ₹700 to ₹1,500 per year for the registrar's price. Renewal prices can differ from the first-year price.                                                                                                                                                                                                                                                        |

Mitigations for the sleeping API (all optional): an uptime monitor pinging `/api/v1/health` every few minutes keeps it warm (check Render's terms on keep-alive pings); or accept the cold start, since the public pages are static and still load instantly from Vercel. The contact form shows a clear message if the API cannot be reached, and WhatsApp, phone and email links always work.

## Environment variable checklist

Every variable is described in `backend/.env.example` and `frontend/.env.example`. Generate secrets with `openssl rand -hex 32`. **Never commit a real value.**

### Vercel (site)

| Variable                         | Value in production                               | Notes                                                                                |
| -------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SITE_URL`           | `https://<site>` (no trailing slash)              | Canonical URLs, sitemap, robots. Change it when a custom domain is attached          |
| `NEXT_PUBLIC_API_URL`            | `https://<api>` (no trailing slash, no `/api/v1`) | Public: visible in the browser. Needed at **build** time too (see the note below)    |
| `API_URL`                        | `https://<api>`                                   | Server-only target of the `/api/v1/*` rewrite. Optional (defaults to the line above) |
| `REVALIDATE_SECRET`              | the same secret as on the API                     | Server-only                                                                          |
| `NEXT_PUBLIC_ANALYTICS_PROVIDER` | `off`                                             | Leave off unless the client opts in                                                  |

The site's Content Security Policy `img-src` and `connect-src` entries are derived from `NEXT_PUBLIC_API_URL` when `next.config.ts` is evaluated at **build** time, as is the browser bundle's API base. If the API origin changes (a new Render service, a custom API domain), changing the variable is not enough: **redeploy the site so it rebuilds**, or the browser will block requests to the new origin.

### Render (API)

`render.yaml` pre-declares all of these; the ones marked "ask" are prompted for when the blueprint is applied.

| Variable                                                                 | Value                             | Notes                                                                                                                        |
| ------------------------------------------------------------------------ | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                                               | `production`                      | Enables strict secret checks and HSTS                                                                                        |
| `DATABASE_URL` (ask)                                                     | Neon **direct** connection string | See [Neon](#2-the-database-neon)                                                                                             |
| `CORS_ORIGINS` (ask)                                                     | `https://<site>`                  | **The exact site origin.** Comma-separate more than one (for example the custom domain and the `*.vercel.app` URL)           |
| `FRONTEND_REVALIDATE_URL` (ask)                                          | `https://<site>/api/revalidate`   | Where "Publish" refreshes the site                                                                                           |
| `REVALIDATE_SECRET` (ask)                                                | the same as on Vercel             | At least 32 characters                                                                                                       |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`, `IP_HASH_SALT` | generated by Render               | Long random values; the access and refresh secrets differ. Back them up if you move hosts (changing them signs everyone out) |
| `COOKIE_SECURE`                                                          | `true`                            | The API refuses to start in production otherwise                                                                             |
| `TRUST_PROXY`                                                            | `1`                               | Number of proxies in front of the API. See [TRUST_PROXY setting](#the-trust_proxy-setting)                                   |
| `MAIL_PROVIDER` (+ `RESEND_API_KEY`, `MAIL_FROM` (ask))                  | `resend`                          | `console` only prints mail to the logs: enquiries are still stored, but nobody is emailed                                    |
| `OWNER_NOTIFY_EMAIL`                                                     | the owner's address               | Defaults to the client email from the brief                                                                                  |
| `STORAGE_PROVIDER` + `CLOUDINARY_*` (ask)                                | `cloudinary`                      | Required on free Render: local files are lost on every redeploy and restart                                                  |
| `ENQUIRY_RETENTION_MONTHS`                                               | `24`                              | Privacy retention window                                                                                                     |

The API validates all of this at start-up and exits with a readable list of problems, so a missing or weak value shows up in the first deploy log rather than as a runtime surprise.

### The TRUST_PROXY setting

The API rate-limits by client IP (5 enquiries per hour, 5 logins per 15 minutes, 100 requests per minute) and stores only a salted hash of the IP. Behind a proxy the socket address is the proxy's, not the visitor's, so `TRUST_PROXY` is the number of proxies between the visitor and the API. The API then takes the client IP from the entry that the outermost trusted proxy wrote in `X-Forwarded-For`, and ignores anything the client prepended.

| `TRUST_PROXY`             | Effect                                                                                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `false`                   | The socket address (the proxy's). **All visitors share one IP**, so one visitor's 5 enquiries block everyone for an hour. Only for setups with no proxy in front          |
| `1`                       | One proxy in front (browser to Render). Real per-visitor IPs. Requests that go through the Vercel rewrite are counted under Vercel's address                              |
| `2`                       | Two proxies in front (browser to Vercel to Render). Real per-visitor IPs on that path, but the public form posts straight to the API, so this count would be wrong for it |
| a list of proxy IPs/CIDRs | Trusts only those proxies. Use it when their addresses are fixed                                                                                                          |
| `true`                    | Trusts every `X-Forwarded-For` entry, so **any caller can choose the IP their limits count them under**. Refused in production                                            |

The count must match the real chain. A count that is too high brings back the spoofing: a caller's made-up entry is then taken as the client IP. A count that is too low makes every visitor count under a proxy's address. The hosting chain differs between setups, so confirm the value once after each deployment by logging `request.ip` for a request from your own browser.

For this site, `1` is the value to use on Render: the public enquiry form, the one the 5-per-hour limit protects, posts straight to the API. Admin traffic that goes through the Vercel rewrite is counted under Vercel's address, which is shared across admins; the per-account login limit still applies to each admin. If that sharing causes problems, route the public form through the same path and revisit the count.

The other layers do not depend on the IP: the honeypot and minimum-fill-time check, the per-account login lockout (5 failures lock the account for 15 minutes regardless of IP), and Zod validation. The `CAPTCHA_PROVIDER` setting exists in the configuration, but **no captcha check is wired into the enquiry flow yet**, so setting it does nothing today; adding one is listed in [ROADMAP.md](ROADMAP.md) if abuse appears.

## Run it locally first

These commands were run for this document in a fresh copy of the repository (results in the last column).

| Step                   | Command                                                                                                                                          | Result when verified                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Install                | `pnpm install --frozen-lockfile`                                                                                                                 | Done in about 3 seconds from a warm pnpm store                                               |
| Env files              | `cp backend/.env.example backend/.env && cp frontend/.env.example frontend/.env.local`                                                           | Example values work for development                                                          |
| Database               | `docker compose up -d db` (or a local PostgreSQL 16 and a `DATABASE_URL`)                                                                        | Docker daemon not available here; a local PostgreSQL was used instead                        |
| Migrate and seed       | `pnpm --filter backend db:migrate && pnpm --filter backend db:seed`                                                                              | Migration `init` applied, "Seed complete."                                                   |
| First admin            | `ADMIN_EMAIL=owner@example.com ADMIN_PASSWORD='<12+ chars>' pnpm --filter backend admin:create` (or run it without the variables to be prompted) | "Created OWNER account"; sign-in through the site rewrite set `ska_at`, `ska_rt`, `ska_csrf` |
| API in production mode | `pnpm --filter backend build`, then `NODE_ENV=production node dist/server.js` inside `backend/` with the production variables                    | Health and readiness answered, HSTS and the API CSP present                                  |
| Site production build  | `pnpm --filter frontend build`, then `pnpm --filter frontend start`                                                                              | Built (33 static pages generated); `start` serves on port 3000                               |
| Smoke test             | `SITE_URL=http://localhost:3000 API_URL=http://localhost:4000 scripts/smoke.sh`                                                                  | 19 checks passed (ran on ports 3100 and 4100 to avoid a clash)                               |

## Step by step

### 1. Accounts to create

GitHub (the repository), Vercel, Render, Neon, Cloudinary, Resend (or an SMTP mailbox). Sign each up with the client's own details where the account will be theirs to keep.

### 2. The database (Neon)

1. Create a Neon project (PostgreSQL 16, a region near your users; for India pick the closest available region).
2. Copy the **direct** connection string (the host _without_ `-pooler`) with `sslmode=require`. Reasons: Prisma's `migrate deploy` takes a database lock that the pooled endpoint does not support, and a single small API instance does not need pooling. (Standard Prisma-with-Neon guidance; not exercised here.)
3. Keep it for the Render step as `DATABASE_URL`. Do not commit it.

### 3. The API on Render

1. In Render choose **New, Blueprint**, connect the GitHub repository and select `render.yaml` at the repository root. It creates the `sk-aurum-api` web service: Docker runtime, `backend/Dockerfile` built from the repository root, health check `/api/v1/health/ready`.
2. Render asks for each `sync: false` variable. Enter `DATABASE_URL`, the Cloudinary values and the Resend values, plus placeholders for `CORS_ORIGINS`, `FRONTEND_REVALIDATE_URL` and `REVALIDATE_SECRET` if the site does not exist yet. You will correct them in step 5.
3. Generate the revalidate secret once (`openssl rand -hex 32`) and keep it: it is pasted into Render and Vercel.
4. Deploy. **Migrations run automatically**: the image's default start command is `prisma migrate deploy && node dist/server.js`, so the schema is applied before the API takes traffic, and the deploy log shows the result. On a paid plan you can move migrations into a separate release step by uncommenting `preDeployCommand` and `dockerCommand` in `render.yaml` (whether the free plan supports a pre-deploy command is **unverified**, which is why the default does not rely on it).
5. Open `https://<api>/api/v1/health/ready`. Expect `{"data":{"status":"ok","db":"ok"}}`. On the free plan the first call may take a while: it is waking up.
6. Open `https://<api>/docs` for the live API reference.

The Dockerfile was written without a Docker daemon available and **has not been built** in this environment. The first Render build is its first real test; if it fails, the build log names the step. The paths it depends on (`backend/prisma`, `backend/src`, the workspace files) are all present.

### 4. Seed the content and create the owner (from your own computer)

The production image contains only compiled code and production dependencies, so seeding and account creation are run from a developer machine pointed at the production database. Free Render plans also have no shell access.

```bash
# in a clone of the repository, after `pnpm install`
export DATABASE_URL='<the Neon direct connection string>'

pnpm --filter backend db:seed           # approved copy + six categories (never overwrites later admin edits)
pnpm --filter backend admin:create      # prompts for the owner's email and a password of 12+ characters
```

`db:seed` is safe to run again. Use a strong, unique password and give it to the owner privately; there are no default credentials. The owner can create editor accounts from the admin panel. If the owner is ever locked out or forgets the password: `pnpm --filter backend admin:create --reset-password` (with the same `DATABASE_URL`), which also signs out every session.

### 5. The site on Vercel

1. **Add New, Project**, import the repository.
2. **Root Directory: `frontend`.** Framework preset: Next.js (detected). Install command: leave the default; Vercel detects pnpm from the lockfile and the pinned `packageManager`. Node version 22.
3. Add the Vercel environment variables from the table above, for Production (and Preview if you want previews to talk to the API). `REVALIDATE_SECRET` must equal the one on Render.
4. Deploy. Note the production URL, `https://<site>`.
5. Go back to Render and set, then redeploy:
   - `CORS_ORIGINS` = `https://<site>`
   - `FRONTEND_REVALIDATE_URL` = `https://<site>/api/revalidate`
   - `REVALIDATE_SECRET` = the same value as on Vercel
6. If the site was built while the API was asleep or misconfigured it may show fallback copy; trigger a redeploy on Vercel, or open the admin and press **Publish** (step 6).

Production deploys come from `main`; every pull request gets a preview URL. A preview URL is a different origin from `CORS_ORIGINS`, so the admin login does not work on previews unless that origin is added to `CORS_ORIGINS` too; the public pages work either way.

### 6. First sign-in and wiring check

1. Open `https://<site>/admin/login`, sign in with the owner account.
2. Change one sentence in the content editor, press **Publish**. The panel reports the last-published time and whether the site was told to refresh. If it says the refresh failed, the usual causes are a wrong `FRONTEND_REVALIDATE_URL` or a `REVALIDATE_SECRET` that differs between Render and Vercel.
3. Reload the public page and confirm the edit is live.
4. Submit the contact form once from the real site and confirm the owner receives the email and the enquiry appears in the admin inbox.

### 7. Post-deploy smoke test

```bash
SITE_URL=https://<site> API_URL=https://<api> scripts/smoke.sh
```

`scripts/smoke.sh` checks the API health and readiness, `/content`, `/categories` and each of the six category slugs, the site home page, sitemap, robots, a category page, the admin login page, that the same-origin `/api/v1` rewrite reaches the API, and that `POST /api/revalidate` without the secret is rejected with 401. It makes no changes and exits non-zero if any check fails. (Allow for the free-tier cold start: the script waits up to 60 seconds per request.)

## Attaching a domain (once it is bought)

Do this only after the client has **verified availability and purchased** the domain. None of skaurum.com, skaurum.in or skaurum.co.in is confirmed to be available.

1. Buy the domain at a registrar of the client's choice (budget: ₹700 to ₹1,500 per year).
2. In Vercel: Project, Settings, Domains, add the domain (and `www`). Vercel shows the exact DNS records to create; use those rather than records copied from a guide, because Vercel's recommended values can change.
3. Add the records at the registrar's DNS panel. HTTPS certificates are issued by Vercel automatically.
4. Update everything that mentions the old origin: Vercel `NEXT_PUBLIC_SITE_URL` (redeploy), Render `CORS_ORIGINS` and `FRONTEND_REVALIDATE_URL` (redeploy). Keep the old `*.vercel.app` origin in `CORS_ORIGINS` for a while if people may still use it.
5. Run the smoke test against the new origin. Submit a sitemap in Google Search Console if the client wants it.
6. If mail is sent from the domain, add Resend's SPF/DKIM records and set `MAIL_FROM` to an address on it.

## Rollback

| What went wrong          | How to roll back                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A bad site deploy        | Vercel: Project, Deployments, open the last good production deployment, **Instant Rollback** (promotes it with no rebuild). Hobby may limit how far back you can roll; failing that, revert the commit on `main`.                                                                                                                                                                                                                                                                                         |
| A bad API deploy         | Render: the service's **Events or Deploys** list, **Rollback** to the previous successful deploy. Or revert the commit and let auto-deploy run.                                                                                                                                                                                                                                                                                                                                                           |
| A bad database migration | **Prisma has no automatic down-migration.** `migrate deploy` only moves forward, and rolling the API image back does not roll the schema back. Prefer small, additive migrations (add a nullable column, deploy, backfill, then tighten) so the previous API version still works against the new schema. To undo a migration, write a new corrective migration. For data loss, restore from Neon's backup or branch history (the window on the free plan is short, and a restore was not exercised here). |
| Wrong content published  | Edit it back in the admin panel and press Publish. Every change is in the audit log (OWNER only) with who changed what.                                                                                                                                                                                                                                                                                                                                                                                   |
| Leaked or lost secret    | Rotate it on Render (`JWT_*`, `CSRF_SECRET` sign everyone out; `REVALIDATE_SECRET` must change on both hosts) and redeploy.                                                                                                                                                                                                                                                                                                                                                                               |

Before any migration that drops or rewrites data, take a Neon backup or branch first.

## Manual steps

Everything an AI or a script cannot do for you, in order. Tick them off.

- [ ] Create the GitHub, Vercel, Render, Neon, Cloudinary and Resend accounts (or SMTP mailbox).
- [ ] Push the repository to GitHub (`https://github.com/ohsinnerman/sk_aurum.git`) and let Vercel and Render read it.
- [ ] Neon: create the project and copy the direct connection string.
- [ ] Render: apply the blueprint and enter every prompted secret; confirm `/api/v1/health/ready`.
- [ ] Cloudinary: note cloud name, API key and API secret.
- [ ] Resend: verify a sending domain (needs a domain) or provide SMTP details; set `MAIL_FROM`.
- [ ] Generate one `REVALIDATE_SECRET` and enter the same value on Render and Vercel.
- [ ] Vercel: import the project with Root Directory `frontend`, add the variables, deploy.
- [ ] Render: set `CORS_ORIGINS` and `FRONTEND_REVALIDATE_URL` to the real site origin; redeploy.
- [ ] From a developer machine: run `db:seed` and `admin:create` against the production database.
- [ ] Sign in, press Publish, submit a test enquiry, run `scripts/smoke.sh`.
- [ ] Check Vercel's terms for the Hobby plan against the client's use; upgrade if required.
- [ ] Confirm domain availability, buy a domain, attach it (above), update the origins, re-run the smoke test.
- [ ] Hand the owner their login and the [admin guide](ADMIN_GUIDE.md); agree who receives the `OWNER_NOTIFY_EMAIL` mail.
- [ ] Supply the items in [CLIENT_ASSETS_NEEDED.md](CLIENT_ASSETS_NEEDED.md) and get the privacy policy reviewed by a lawyer before launch.
- [ ] Optional: an uptime monitor on `/api/v1/health`; Dependabot is already configured for weekly dependency updates.
