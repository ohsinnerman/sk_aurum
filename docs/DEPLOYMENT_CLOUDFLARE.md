# Deploying SK AURUM on Cloudflare

Everything runs on your Cloudflare account except the database:

| Part                         | Where                                                                    | Config                                                                         |
| ---------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Website (Next.js)            | Cloudflare Worker `sk-aurum-web` (OpenNext)                              | `frontend/wrangler.jsonc`, `frontend/open-next.config.ts`                      |
| Page cache / Publish refresh | R2 bucket `sk-aurum-web-cache`, D1 `sk-aurum-web-tags`, a Durable Object | same                                                                           |
| API (Fastify, unchanged)     | Cloudflare Container behind Worker `sk-aurum-api`                        | `backend/wrangler.jsonc`, `backend/cloudflare/worker.ts`, `backend/Dockerfile` |
| Product photos               | R2 bucket `sk-aurum-media` (public)                                      | `STORAGE_PROVIDER=r2`                                                          |
| Database                     | Neon Postgres (Cloudflare has no Postgres)                               | `DATABASE_URL`                                                                 |
| Email                        | Resend                                                                   | `RESEND_API_KEY`, `MAIL_FROM`                                                  |

**Cost:** the Workers Paid plan (about $5/month) is required for Containers, plus small Container usage while the API is awake. The API sleeps after 15 minutes without traffic; the first request after that takes a few seconds while it starts. Neon, Resend and R2 are free at this size.

Allow about an hour the first time. Commands are run from the repository root on your own computer.

## Free plan ($0 a month)

Containers are not available on the Workers Free plan, so the $0 setup runs the **API on Render's free plan** instead
(the `render.yaml` blueprint, already set up for R2 photos). Everything else is the same:

| Part           | Free setup                                        |
| -------------- | ------------------------------------------------- |
| Website        | Cloudflare Worker `sk-aurum-web` (Workers Free)   |
| API            | Render free web service, from `render.yaml`       |
| Product photos | Cloudflare R2 `sk-aurum-media` (free up to 10 GB) |
| Database       | Neon free                                         |
| Email          | Resend free (100 emails a day)                    |

Steps: do **0** (Docker and the Paid plan are not needed), **1** and **2** below. Then, instead of step 3, deploy the API on
Render as in [DEPLOYMENT.md](DEPLOYMENT.md) step 3, entering the R2 values (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
`R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BASE_URL`) where it asks; the API address is then `https://<service>.onrender.com`. Then do steps **4**, **5** (with
that Render address as `NEXT_PUBLIC_API_URL` and `API_URL`) and **6**, and set `CORS_ORIGINS` and
`FRONTEND_REVALIDATE_URL` on Render to the Worker site address.

What the free plan costs you in practice:

- **The API sleeps after 15 minutes without traffic.** The first contact-form send or admin login after that waits about
  30 to 60 seconds while Render wakes it. Visitors browsing pages are not affected: pages are served from Cloudflare's
  cache, with the bundled copy as a fallback.
- **Cloudflare Free allows 10 ms of CPU per request and 100,000 requests a day.** Cached pages fit easily. Rebuilding a
  page after **Publish**, or rendering an admin page, can occasionally exceed 10 ms; if Publish then reports that the
  refresh failed, click Publish again, and if it keeps failing, the $5 Paid plan removes the limit (no code changes).
- No uptime guarantee on any free tier. Upgrading later is only a plan change: Render Starter for an always-on API,
  or Workers Paid plus step 3 to move the API onto Cloudflare.

## 0. Before you start

- Node 22, Git, pnpm (`corepack enable`), and **Docker Desktop running**: `wrangler` builds the API image locally and uploads it.
- A Cloudflare account with the **Workers Paid** plan (Dashboard → Workers & Pages → Plans).
- The code and the Cloudflare login:

```bash
git clone https://github.com/ohsinnerman/sk_aurum.git && cd sk_aurum && pnpm install
```

```bash
pnpm --filter frontend exec wrangler login
```

- Note your **Account ID** (`pnpm --filter frontend exec wrangler whoami`) and your **workers.dev subdomain** (Dashboard → Workers & Pages → right side, e.g. `yourname.workers.dev`). Your addresses will be:
  - site: `https://sk-aurum-web.<subdomain>.workers.dev`
  - API: `https://sk-aurum-api.<subdomain>.workers.dev`

Generate secrets (run once per value and keep them in a password manager):

```bash
openssl rand -hex 32
```

You need five different values: `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`, `IP_HASH_SALT` and `REVALIDATE_SECRET`. `REVALIDATE_SECRET` is given to both Workers; never reuse one value for two names.

## 1. Database (Neon) and email (Resend)

Same as before: see [DEPLOYMENT.md](DEPLOYMENT.md) step 2 (Neon, **direct** connection string, `sslmode=require`) and Resend (verified domain, API key, a `MAIL_FROM` on that domain).

## 2. Storage: R2 buckets and D1

```bash
pnpm --filter frontend exec wrangler r2 bucket create sk-aurum-web-cache
```

```bash
pnpm --filter frontend exec wrangler r2 bucket create sk-aurum-media
```

```bash
pnpm --filter frontend exec wrangler d1 create sk-aurum-web-tags
```

1. Copy the `database_id` the last command prints into `frontend/wrangler.jsonc` (replace `00000000-…`).
2. Make the photos bucket public: Dashboard → R2 → `sk-aurum-media` → Settings → Public access → enable the **r2.dev** URL (or connect a custom domain later). Note the URL, e.g. `https://pub-xxxx.r2.dev`.
3. Create an R2 token for the API: Dashboard → R2 → Manage API tokens → Create → **Object Read & Write**, only bucket `sk-aurum-media`. Note the **Access Key ID** and **Secret Access Key**.

## 3. API (Worker + Container)

Edit the `vars` block in `backend/wrangler.jsonc`:

| Key                       | Value                                                                     |
| ------------------------- | ------------------------------------------------------------------------- |
| `CORS_ORIGINS`            | `https://sk-aurum-web.<subdomain>.workers.dev` (exact, no trailing slash) |
| `FRONTEND_REVALIDATE_URL` | `https://sk-aurum-web.<subdomain>.workers.dev/api/revalidate`             |
| `R2_PUBLIC_BASE_URL`      | the r2.dev URL from step 2 (no trailing slash)                            |
| `MAIL_FROM`               | e.g. `SK AURUM <noreply@yourdomain.com>`                                  |

Set the secrets. Run this once per name, pasting the value when asked:

```bash
pnpm --filter backend exec wrangler secret put DATABASE_URL
```

Names: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`, `IP_HASH_SALT`, `REVALIDATE_SECRET`, `RESEND_API_KEY`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.

Deploy (Docker must be running; the first build takes a few minutes):

```bash
pnpm --filter backend cf:deploy
```

Check it. The first request starts the container, so allow up to a minute for the very first one:

```bash
curl https://sk-aurum-api.<subdomain>.workers.dev/api/v1/health/ready
```

Expected: `{"data":{"status":"ok","db":"ok"}}`. Database tables are created automatically when the container starts.

## 4. Content and the owner login (from your computer)

```bash
export DATABASE_URL='<your Neon direct connection string>'
```

```bash
pnpm --filter backend db:seed
```

```bash
pnpm --filter backend admin:create
```

On Windows PowerShell use `$env:DATABASE_URL='<…>'` instead of `export`.

## 5. Website (Worker)

The site reads these at **build** time, so set them in the same terminal before deploying:

```bash
export NEXT_PUBLIC_SITE_URL=https://sk-aurum-web.<subdomain>.workers.dev NEXT_PUBLIC_API_URL=https://sk-aurum-api.<subdomain>.workers.dev API_URL=https://sk-aurum-api.<subdomain>.workers.dev NEXT_PUBLIC_MEDIA_URL=https://pub-xxxx.r2.dev
```

(PowerShell: set each with `$env:NAME='value'`.)

```bash
pnpm --filter frontend exec wrangler secret put REVALIDATE_SECRET
```

Paste the **same** value as the API's `REVALIDATE_SECRET`.

```bash
pnpm --filter frontend cf:deploy
```

## 6. Test

1. Open the site address: every page should load.
2. `/admin/login` → sign in → Content → change a word → Save → **Publish** → reload the public page: the change appears.
3. Upload a product photo in the admin: it should display (served from the r2.dev URL).
4. Send the contact form: the enquiry appears in the admin and an email arrives.
5. Automatic check:

```bash
SITE_URL=https://sk-aurum-web.<subdomain>.workers.dev API_URL=https://sk-aurum-api.<subdomain>.workers.dev scripts/smoke.sh
```

## If something goes wrong

| What you see                             | Fix                                                                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `cf:deploy` on the API fails at "docker" | Start Docker Desktop and retry                                                                                                       |
| API returns 500 on the first request     | Check `pnpm --filter backend exec wrangler tail`; usually a missing secret (the API lists every missing or weak setting at start-up) |
| Admin login fails                        | `CORS_ORIGINS` must exactly equal the site address, no trailing slash; redeploy the API                                              |
| Publish says it could not refresh        | `REVALIDATE_SECRET` differs between the two Workers, or `FRONTEND_REVALIDATE_URL` is wrong                                           |
| Photos upload but do not show            | `NEXT_PUBLIC_MEDIA_URL` was not set when the site was built, or the bucket is not public; rebuild with step 5                        |
| Changed the API address                  | Rebuild and redeploy the site (step 5): addresses are baked in at build time                                                         |

## Later: your own domain

Add the domain to Cloudflare (Dashboard → Add a domain), then attach it under each Worker → Settings → Domains & Routes (e.g. `www.yourdomain.com` for the site, `api.yourdomain.com` for the API, `media.yourdomain.com` for the photos bucket). Then update `CORS_ORIGINS`, `FRONTEND_REVALIDATE_URL` and `R2_PUBLIC_BASE_URL` in `backend/wrangler.jsonc`, redeploy the API, and redeploy the site with the new addresses (step 5).
