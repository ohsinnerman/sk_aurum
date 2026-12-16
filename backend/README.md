# SK AURUM API

Fastify 5 + Prisma 7 + PostgreSQL, ESM, TypeScript strict. OpenAPI at `/docs` (JSON at `/docs/json`).
Contract with the frontend: [`docs/API_CONTRACT.md`](../docs/API_CONTRACT.md).

## Run locally

```bash
docker compose -f backend/docker-compose.yml up -d db   # or use a local Postgres
cp backend/.env.example backend/.env                      # then edit secrets
pnpm install
pnpm --filter backend db:migrate        # creates and applies migrations (dev)
pnpm --filter backend db:seed           # loads the approved copy and six categories
pnpm --filter backend dev               # http://localhost:4000
```

## Scripts

| Script                | What it does                                                                |
| --------------------- | --------------------------------------------------------------------------- |
| `dev`                 | `tsx watch src/server.ts` on port 4000                                      |
| `build` / `start`     | `prisma generate`, `tsc` to `dist/`; `node dist/server.js`                  |
| `lint` / `typecheck`  | ESLint (typescript-eslint, flat config); `tsc --noEmit`                     |
| `test`                | Vitest against the `skaurum_test` database (set `DATABASE_URL_TEST`)        |
| `test:coverage`       | v8 coverage, line threshold 85                                              |
| `db:migrate`          | `prisma migrate dev`. `db:migrate:deploy` for CI and production             |
| `db:seed`, `db:reset` | Idempotent seed (never overwrites admin edits unless `SEED_OVERWRITE=true`) |
| `admin:create`        | Creates the first OWNER account. Implemented in B2. No default credentials  |

`prisma generate` runs on `postinstall` and `build`, so a fresh clone works. The generated client is in
`src/generated/prisma` (gitignored). Prisma 7 does not read `.env` itself: `prisma.config.ts`, `server.ts`
and the seed load `backend/.env` with `process.loadEnvFile`.

## Design notes

- `buildApp({ env, prisma?, mailer?, storage?, clock? })` injects every side-effecting dependency.
- Build uses plain `tsc` (no bundler): the output mirrors `src/` in `dist/`, including the generated client.
- Docker: `backend/Dockerfile`, built from the repository root. The default `CMD` runs
  `prisma migrate deploy` then the server. See `docker-compose.yml` (`--profile full`).
- Reserved for later (no models yet): customers, cart, orders, payments, shipping. See `docs/ROADMAP.md`.
