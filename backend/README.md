# SK AURUM API

Fastify 5 + Prisma 7 + SQLite (Cloudflare D1 in production), ESM, TypeScript strict. OpenAPI at `/docs` on the Node
server (JSON at `/docs/json`). Contract with the frontend: [`docs/API_CONTRACT.md`](../docs/API_CONTRACT.md).

## Run locally

```bash
cp backend/.env.example backend/.env    # the example values work for development
pnpm install
pnpm --filter backend db:migrate        # creates backend/data/dev.db from migrations/*.sql
pnpm --filter backend db:seed           # loads the approved copy and six categories
pnpm --filter backend dev               # http://localhost:4000
```

Same thing as a Cloudflare Worker with a local D1 database (what production runs):

```bash
pnpm --filter backend d1:migrate:local && pnpm --filter backend d1:seed --local
pnpm --filter backend cf:dev            # http://localhost:8787, settings in backend/.dev.vars
```

## Two runtimes, one application

|               | Node (`src/server.ts`)                           | Cloudflare Worker (`cloudflare/api-worker.ts`)                |
| ------------- | ------------------------------------------------ | ------------------------------------------------------------- |
| Used for      | local development, tests, CLIs                   | production                                                    |
| Web framework | Fastify                                          | fastify-lite (`cloudflare/lite`), aliased in `wrangler.jsonc` |
| Database      | SQLite file via `@prisma/adapter-better-sqlite3` | D1 binding `DB` via `@prisma/adapter-d1`                      |
| Images        | sharp: resize, variants, WebP                    | `media.image.workers.ts`: metadata stripped, no resize        |
| Retention job | timer inside the server                          | cron trigger                                                  |

`pnpm test` runs the suite on Node; `pnpm test:lite` runs the same suite with fastify-lite in place of Fastify.

## Database changes

1. Edit `prisma/schema.prisma`.
2. `pnpm --filter backend db:diff <short_name>` writes `migrations/000N_<short_name>.sql`. Review it.
3. `pnpm --filter backend db:migrate` (local file), `d1:migrate:local` (wrangler dev), `d1:migrate` (production).

D1 has **no transactions** (Prisma's D1 adapter runs `$transaction` calls as separate statements). Do not rely on
`$transaction` for correctness: make each step safe on its own, decide races with a single conditional statement, or
undo the first step when a later one fails. Examples: `auth.repository.ts` (`rotateRefreshToken`),
`enquiries.repository.ts` (`createEnquiry`), `media.repository.ts` (`create`).

## Scripts

| Script                                                | What it does                                                                      |
| ----------------------------------------------------- | --------------------------------------------------------------------------------- |
| `dev`                                                 | `tsx watch src/server.ts` on port 4000                                            |
| `build` / `start`                                     | `prisma generate`, `tsc` to `dist/`; `node dist/server.js`                        |
| `lint` / `typecheck` / `cf:typecheck`                 | ESLint; `tsc --noEmit`; the Worker code                                           |
| `test` / `test:coverage` / `test:lite`                | Vitest on a temporary SQLite file; with coverage thresholds; against fastify-lite |
| `db:migrate`, `db:diff`, `db:seed`                    | Local SQLite: apply migrations, write the next one, load the approved copy        |
| `admin:create`                                        | Creates the first OWNER account in the local database. No default credentials     |
| `cf:dev`, `cf:build`, `cf:deploy`                     | Worker: local run, bundle dry run, deploy                                         |
| `d1:migrate`, `d1:seed`, `d1:admin`, `d1:admin:reset` | The same for D1 (`--local` or `:local` for wrangler dev). See `src/cli/d1.ts`     |

`prisma generate` runs on `postinstall` and `build`, so a fresh clone works. The generated clients are in
`src/generated/prisma` and `src/generated/prisma-workers` (gitignored).

## Design notes

- `buildApp({ env, prisma, processImage?, mailer?, storage?, clock?, apiDocs? })` injects every side-effecting dependency.
- Reserved for later (no models yet): customers, cart, orders, payments, shipping. See `docs/ROADMAP.md`.
