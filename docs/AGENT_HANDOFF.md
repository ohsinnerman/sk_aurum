# Agent handoff: environment facts

Shared notes for every agent working in this repo. Read this before starting.

## Roles

| Role        | Model                  | Does                                                                            |
| ----------- | ---------------------- | ------------------------------------------------------------------------------- |
| advisor     | Opus                   | Plans phases, writes specs, reviews, runs tests, commits, keeps the task list   |
| code-writer | Sonnet (medium effort) | Builds features from a spec, with tests                                         |
| bug-fixer   | Haiku                  | Fixes one contained bug given with its output; escalates after two failed tries |

## Toolchain (verified 2026-12-16)

- Node 22, pnpm 10.28 (`packageManager` pinned in root `package.json`).
- Pinned versions where `latest` is unsafe:
  - `typescript@5.9.x` (not 7.x: ecosystem tooling lags the native compiler).
  - `prisma@7.10.1`, `@prisma/client@7.10.1`, `@prisma/adapter-pg@7.10.1` (npm `latest` for prisma is an 8.0 RC).
  - `@playwright/test@1.63.0`: must match the preinstalled Chromium at `/opt/pw-browsers`. Never run `playwright install`.
- Prisma 7 setup that works here: generator `provider = "prisma-client"` with an `output` path, `datasource db { provider = "postgresql" }` with no `url`, the URL in `prisma.config.ts` via `defineConfig({ datasource: { url } })`, and `@prisma/adapter-pg` at runtime.

## Local Postgres (this container)

- Running on `localhost:5432`, user `postgres`, trust auth, no password.
- Databases: `skaurum` (dev) and `skaurum_test` (tests).
- If it is down: `su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pgdata -l /tmp/pgdata/log -o '-p 5432 -k /tmp' start"`.
- In CI and on developer machines it comes from `docker compose up -d db` instead.

## Network

Package registries, GitHub and Google Fonts are reachable. Arbitrary hosts are not. Do not add dependencies that download binaries from other hosts at install time.

## Ownership

`frontend/` and `backend/` are separate packages. Do not edit the other package unless your spec says so. Root config files belong to the advisor.
