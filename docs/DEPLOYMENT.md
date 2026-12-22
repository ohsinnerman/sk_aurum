# Deploying SK AURUM on Cloudflare

Everything runs on one Cloudflare account and fits the **Workers Free plan ($0 a month)**:

| Part                         | Where                                                                    | Config                                                       |
| ---------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Website (Next.js)            | Cloudflare Worker `sk-aurum-web` (OpenNext)                              | `frontend/wrangler.jsonc`, `frontend/open-next.config.ts`    |
| Page cache / Publish refresh | R2 bucket `sk-aurum-web-cache`, D1 `sk-aurum-web-tags`, a Durable Object | same                                                         |
| API                          | Cloudflare Worker `sk-aurum-api`                                         | `backend/wrangler.jsonc`, `backend/cloudflare/api-worker.ts` |
| Database                     | Cloudflare D1 `sk-aurum-db` (binding `DB`)                               | `backend/wrangler.jsonc`, `backend/migrations/*.sql`         |
| Product photos               | R2 bucket `sk-aurum-media` (public)                                      | `STORAGE_PROVIDER=r2`                                        |
| Email                        | Resend (the only service outside Cloudflare)                             | `RESEND_API_KEY`, `MAIL_FROM`                                |

**Cost:** $0 at this size. All of these services have free tiers that a site like this stays well within (check
Cloudflare's and Resend's pricing pages for the current limits; Resend's free plan allows about 100 emails a day).
No uptime guarantee on any free tier.

Allow about an hour the first time. Commands are run from the repository root on your own computer.

## How the API fits the Free plan

The API is the same application as the Node server, bundled for Workers with a small Fastify-compatible core
(`backend/cloudflare/lite`, because Fastify itself compiles code at runtime, which Workers forbid). The whole backend
test suite also runs against that core (`pnpm --filter backend test:lite`). The trade-offs, all accepted for an
enquiries-and-catalogue site with one or two admins:

- **D1 has no transactions.** The code is written for that: every multi-step write either cannot conflict (a single
  conditional update decides races) or undoes its first step if a later one fails. See
  [ARCHITECTURE.md](ARCHITECTURE.md), ADR 11.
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
- No `/docs` (OpenAPI) page on the Worker (it is available on the local Node server).

## 0. Before you start

- Node 22, Git and pnpm (`corepack enable`).
- A Cloudflare account (the Free plan is enough) and a Resend account.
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

## 1. Email (Resend)

In Resend, verify a sending domain (this needs a domain you own), create an API key, and choose a `MAIL_FROM` address
on that domain, e.g. `SK AURUM <noreply@yourdomain.com>`. Until a domain exists, enquiries are still saved and shown
in the admin; only the email copies fail (the admin can resend them later).

## 2. Databases and storage

```bash
pnpm --filter backend exec wrangler d1 create sk-aurum-db
```

Copy the `database_id` it prints into `backend/wrangler.jsonc` (`d1_databases`, replace `00000000-…`).

```bash
pnpm --filter frontend exec wrangler d1 create sk-aurum-web-tags
```

Copy that `database_id` into `frontend/wrangler.jsonc`.

```bash
pnpm --filter frontend exec wrangler r2 bucket create sk-aurum-web-cache
```

```bash
pnpm --filter frontend exec wrangler r2 bucket create sk-aurum-media
```

1. Make the photos bucket public: Dashboard → R2 → `sk-aurum-media` → Settings → Public access → enable the **r2.dev** URL (or connect a custom domain later). Note the URL, e.g. `https://pub-xxxx.r2.dev`.
2. Create an R2 token for the API: Dashboard → R2 → Manage API tokens → Create → **Object Read & Write**, only bucket `sk-aurum-media`. Note the **Access Key ID** and **Secret Access Key**.

## 3. Tables, content and the owner login

Create the tables:

```bash
pnpm --filter backend d1:migrate
```

Load the approved starter content (categories, page text, contact settings). Rows that already exist are kept:

```bash
pnpm --filter backend d1:seed
```

Create the owner account (asks for an email and a password, typed twice):

```bash
pnpm --filter backend d1:admin
```

Forgot the password later? `pnpm --filter backend d1:admin:reset` sets a new one and signs out every session.

These commands run the normal code against a temporary file on your computer and send the result to D1 with
`wrangler d1 execute`, so they need the wrangler login from step 0 and nothing else. When an update adds a file to
`backend/migrations/`, run `d1:migrate` again before deploying the API.

## 4. API (Worker)

Edit the `vars` block in `backend/wrangler.jsonc`:

| Key                       | Value                                                                     |
| ------------------------- | ------------------------------------------------------------------------- |
| `CORS_ORIGINS`            | `https://sk-aurum-web.<subdomain>.workers.dev` (exact, no trailing slash) |
| `FRONTEND_REVALIDATE_URL` | `https://sk-aurum-web.<subdomain>.workers.dev/api/revalidate`             |
| `R2_PUBLIC_BASE_URL`      | the r2.dev URL from step 2 (no trailing slash)                            |
| `MAIL_FROM`               | e.g. `SK AURUM <noreply@yourdomain.com>`                                  |

Set the secrets. Run this once per name, pasting the value when asked:

```bash
pnpm --filter backend exec wrangler secret put JWT_ACCESS_SECRET
```

Names: `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CSRF_SECRET`, `IP_HASH_SALT`, `REVALIDATE_SECRET`,
`RESEND_API_KEY`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.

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

## 5. Website (Worker)

The site reads these at **build** time, so set them in the same terminal before **every** website deploy (a new
terminal window starts without them). For skaurum.com:

```bash
export NEXT_PUBLIC_SITE_URL=https://skaurum.com NEXT_PUBLIC_API_URL=https://api.skaurum.com API_URL=https://api.skaurum.com NEXT_PUBLIC_MEDIA_URL=https://media.skaurum.com
```

`cf:deploy` checks them first and stops if any is missing or points at localhost. Without them the build links to
`http://localhost:3000` and shows the bundled fallback text without photos.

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

## Backups and rollback

- **Database:** D1 keeps a point-in-time history (Time Travel; see Cloudflare's D1 docs for how many days your plan
  keeps). To restore, list restore points with `pnpm --filter backend exec wrangler d1 time-travel info DB`, then
  `pnpm --filter backend exec wrangler d1 time-travel restore DB --timestamp=<ISO time>`. For a copy you keep yourself
  (recommended monthly, and before big changes):

```bash
pnpm --filter backend exec wrangler d1 export DB --remote --output=sk-aurum-backup.sql
```

The file contains enquiries (personal data): store it somewhere private and delete old copies.

- **Code:** each `cf:deploy` is a new version. Dashboard → Workers & Pages → the Worker → Deployments → roll back to an
  earlier one, or `pnpm --filter backend exec wrangler rollback` (same for `frontend`). A migration that already ran is
  not undone by a code rollback; restore the database with Time Travel if needed.
- **Photos:** deleting an image in the admin deletes it from R2; there is no undo.

## If something goes wrong

| What you see                          | Fix                                                                                                                     |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| API answers 503 `UNAVAILABLE`         | Run `pnpm --filter backend exec wrangler tail` and send one request: it names the missing or invalid setting            |
| API errors mentioning a missing table | Run `pnpm --filter backend d1:migrate`                                                                                  |
| Occasional "exceeded CPU" errors      | Free plan limit (10 ms per request). Retry; if frequent, switch the account to Workers Paid ($5/month), no code changes |
| Admin login fails                     | `CORS_ORIGINS` must exactly equal the site address, no trailing slash; redeploy the API                                 |
| Publish says it could not refresh     | `REVALIDATE_SECRET` differs between the two Workers, or `FRONTEND_REVALIDATE_URL` is wrong                              |
| Photos upload but do not show         | `NEXT_PUBLIC_MEDIA_URL` was not set when the site was built, or the bucket is not public; rebuild with step 5           |
| Changed the API address               | Rebuild and redeploy the site (step 5): addresses are baked in at build time                                            |
| `d1:admin` says "UNIQUE constraint"   | That email already has an account: use `d1:admin:reset`                                                                 |

## Your own domain

The live site uses `skaurum.com` (registered at GoDaddy, DNS on Cloudflare). To set up a domain from scratch:

1. **Cloudflare → Add a domain** (Free plan, import DNS automatically). In the imported records, delete the
   registrar's parking `A` records for the bare domain and the `www` `CNAME` (Workers cannot attach to names that
   already have records). Keep `MX` and `TXT` records.
2. **At the registrar**, turn DNSSEC off, then replace its nameservers with the two Cloudflare shows. Wait until the
   domain shows **Active** in Cloudflare.
3. **Photos:** R2 → `sk-aurum-media` → Settings → Custom Domains → Connect `media.<domain>`. When it shows Active,
   you may disable the bucket's r2.dev URL.
4. **Config:** the Workers' `routes` (`custom_domain: true`) in `backend/wrangler.jsonc` (`api.<domain>`) and
   `frontend/wrangler.jsonc` (`<domain>`, `www.<domain>`); `CORS_ORIGINS`, `FRONTEND_REVALIDATE_URL` and
   `R2_PUBLIC_BASE_URL` in `backend/wrangler.jsonc`. Deploying attaches the names and creates their DNS records.
5. **Existing photos** store their full address. After changing `R2_PUBLIC_BASE_URL`, rewrite them once:

   ```bash
   pnpm --filter backend exec wrangler d1 execute DB --remote --command "UPDATE MediaAsset SET url = replace(url, '<old base>', '<new base>'), variants = replace(variants, '<old base>', '<new base>');"
   ```

6. **Deploy** the API (step 4), then the website (step 5) with `NEXT_PUBLIC_SITE_URL=https://<domain>`,
   `NEXT_PUBLIC_API_URL` and `API_URL` = `https://api.<domain>`, `NEXT_PUBLIC_MEDIA_URL=https://media.<domain>`.
7. **www:** Rules → Redirect Rules → template **"Redirect from WWW to root"**.
8. Run `scripts/smoke.sh` and `pnpm security:check` against the new addresses.

Once a Worker has a custom domain, wrangler switches its workers.dev address off; both configs say so explicitly
(`workers_dev: false`). Deploy the API and the website back to back: the old website build calls the old API address.

## Manual steps

Everything an AI or a script cannot do for you, in order. Tick them off.

- [ ] Create the Cloudflare and Resend accounts; `wrangler login`.
- [ ] Steps 1 to 5 above (Resend domain, D1 and R2, tables and owner login, both Workers).
- [ ] Sign in, press Publish, submit a test enquiry, run `scripts/smoke.sh`.
- [ ] Confirm domain availability, buy a domain, attach it (above), update the origins, re-run the smoke test.
- [ ] Hand the owner their login and the [admin guide](ADMIN_GUIDE.md); agree who receives the `OWNER_NOTIFY_EMAIL` mail.
- [ ] Supply the items in [CLIENT_ASSETS_NEEDED.md](CLIENT_ASSETS_NEEDED.md) and get the privacy policy reviewed by a lawyer before launch.
- [ ] Optional: an uptime monitor on `/api/v1/health`; a monthly `wrangler d1 export` backup (above).
