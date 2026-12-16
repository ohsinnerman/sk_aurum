# Deploying SK AURUM on Cloudflare

Everything runs on your Cloudflare account except the database, and it fits the **Workers Free plan ($0 a month)**:

| Part                         | Where                                                                    | Config                                                       |
| ---------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Website (Next.js)            | Cloudflare Worker `sk-aurum-web` (OpenNext)                              | `frontend/wrangler.jsonc`, `frontend/open-next.config.ts`    |
| Page cache / Publish refresh | R2 bucket `sk-aurum-web-cache`, D1 `sk-aurum-web-tags`, a Durable Object | same                                                         |
| API                          | Cloudflare Worker `sk-aurum-api`                                         | `backend/wrangler.jsonc`, `backend/cloudflare/api-worker.ts` |
| Product photos               | R2 bucket `sk-aurum-media` (public)                                      | `STORAGE_PROVIDER=r2`                                        |
| Database                     | Neon Postgres (Cloudflare has no Postgres)                               | `DATABASE_URL`                                               |
| Email                        | Resend                                                                   | `RESEND_API_KEY`, `MAIL_FROM`                                |

**Cost:** $0 at this size. Workers Free allows 100,000 requests a day; Neon, Resend (100 emails a day) and R2
(10 GB) are free too. No uptime guarantee on any free tier.

Allow about an hour the first time. Commands are run from the repository root on your own computer.

## How the API fits the Free plan

The API is the same application as the Node server, bundled for Workers with a small Fastify-compatible core
(`backend/cloudflare/lite`, because Fastify itself compiles code at runtime, which Workers forbid). The whole backend
test suite also runs against that core (`pnpm --filter backend test:lite`). The trade-offs, all accepted for an
enquiries-and-catalogue site with one or two admins:

- **Passwords are hashed with PBKDF2-SHA256 (25,000 rounds) instead of Argon2id**, to stay inside the 10 ms CPU limit.
  Online guessing is still stopped by the lockout (5 failures locks the account for 15 minutes) and the login rate
  limit; the weaker part is only if the database itself leaked, so use a long, unique admin password (16+ characters).
- **Photos are stored as uploaded, not resized on the server.** The admin panel rotates, shrinks (2400 px at most) and
  re-encodes each photo in the browser before upload, and the API strips EXIF/GPS data. AVIF uploads are refused by the
  API (the admin panel converts AVIF to WebP before sending, so this only affects other clients).
- **Rate limits are counted per Worker instance**, not across Cloudflare's whole network. They still slow down
  attacks from one place; the account lockout is stored in the database and is global.
- **10 ms of CPU per request.** Normal requests use a few milliseconds. A rare request that goes over is answered with
  an error (try again); if that becomes common, the $5 Workers Paid plan removes the limit with no code changes.
- No `/docs` (OpenAPI) page on the Worker.

Need the full Node server instead (server-side image resizing, `/docs`, no per-request CPU limit)? See
[Paid alternative: API in a Container](#paid-alternative-api-in-a-container), or run the API on Render with
`render.yaml` ([DEPLOYMENT.md](DEPLOYMENT.md) step 3).

## 0. Before you start

- Node 22, Git and pnpm (`corepack enable`).
- A Cloudflare account (the Free plan is enough).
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

Same as before: see [DEPLOYMENT.md](DEPLOYMENT.md) step 2 and Resend (verified domain, API key, a `MAIL_FROM` on that domain).

From Neon, copy **two** connection strings (Dashboard → Connect, both with `sslmode=require`):

- the **pooled** one (host contains `-pooler`): the API Worker uses it, because a Worker opens a fresh connection per request;
- the **direct** one: used only from your computer in step 3 and 4 (database tables, content, owner login).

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

## 3. API (Worker)

Create the database tables (from your computer, with Neon's **direct** connection string):

```bash
export DATABASE_URL='<your Neon direct connection string>'
```

```bash
pnpm --filter backend db:migrate:deploy
```

Run this again whenever an update adds a migration (a new folder in `backend/prisma/migrations`). On Windows
PowerShell use `$env:DATABASE_URL='<…>'` instead of `export`.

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

Names: `DATABASE_URL` (Neon's **pooled** string), `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`,
`IP_HASH_SALT`, `REVALIDATE_SECRET`, `RESEND_API_KEY`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.

Deploy:

```bash
pnpm --filter backend cf:deploy
```

Check it:

```bash
curl https://sk-aurum-api.<subdomain>.workers.dev/api/v1/health/ready
```

Expected: `{"data":{"status":"ok","db":"ok"}}`. A `503` with `"code":"UNAVAILABLE"` means a setting is missing or
invalid: `pnpm --filter backend exec wrangler tail` shows which one on the next request.

The enquiry retention job (deletes enquiries older than `ENQUIRY_RETENTION_MONTHS`, default 24) runs daily from the
Worker's cron trigger.

Optional: [Hyperdrive](https://developers.cloudflare.com/hyperdrive/) pools database connections close to the Worker
and can make API responses faster. Create one with your **direct** Neon string and uncomment the `hyperdrive` block in
`backend/wrangler.jsonc`:

```bash
pnpm --filter backend exec wrangler hyperdrive create sk-aurum-db --connection-string='<direct connection string>'
```

## 4. Content and the owner login (from your computer)

In the same terminal as step 3 (`DATABASE_URL` set to the **direct** string):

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

| What you see                          | Fix                                                                                                                     |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| API answers 503 `UNAVAILABLE`         | Run `pnpm --filter backend exec wrangler tail` and send one request: it names the missing or invalid setting            |
| API errors mentioning a missing table | Run step 3's `db:migrate:deploy` with the direct connection string                                                      |
| Occasional "exceeded CPU" errors      | Free plan limit (10 ms per request). Retry; if frequent, switch the account to Workers Paid ($5/month), no code changes |
| Admin login fails                     | `CORS_ORIGINS` must exactly equal the site address, no trailing slash; redeploy the API                                 |
| Publish says it could not refresh     | `REVALIDATE_SECRET` differs between the two Workers, or `FRONTEND_REVALIDATE_URL` is wrong                              |
| Photos upload but do not show         | `NEXT_PUBLIC_MEDIA_URL` was not set when the site was built, or the bucket is not public; rebuild with step 5           |
| Changed the API address               | Rebuild and redeploy the site (step 5): addresses are baked in at build time                                            |

## Later: your own domain

Add the domain to Cloudflare (Dashboard → Add a domain), then attach it under each Worker → Settings → Domains & Routes (e.g. `www.yourdomain.com` for the site, `api.yourdomain.com` for the API, `media.yourdomain.com` for the photos bucket). Then update `CORS_ORIGINS`, `FRONTEND_REVALIDATE_URL` and `R2_PUBLIC_BASE_URL` in `backend/wrangler.jsonc`, redeploy the API, and redeploy the site with the new addresses (step 5).

## Paid alternative: API in a Container

`backend/wrangler.container.jsonc` runs the Node server (sharp resizing, `/docs`) in a
Cloudflare Container behind a small Worker (`backend/cloudflare/worker.ts`). It needs the **Workers Paid** plan
(about $5/month plus container time while awake; it sleeps after 15 minutes, and the first request after that takes a
few seconds) and **Docker Desktop running** on your computer, because `wrangler` builds `backend/Dockerfile` locally.

Do step 3 above with these differences: set the same `vars` in `backend/wrangler.container.jsonc`, use the
**direct** Neon string for `DATABASE_URL` (the container keeps its connections open, and applies migrations itself
when it starts), and deploy with:

```bash
pnpm --filter backend cf:deploy:container
```

Both builds use the same password hashing (PBKDF2-SHA256), so admin passwords keep working if you switch.
