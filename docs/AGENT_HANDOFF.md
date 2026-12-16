# Agent handoff: environment facts

Shared notes for every agent working in this repo. Read this before starting.

## Roles

| Role        | Model                  | Does                                                                            |
| ----------- | ---------------------- | ------------------------------------------------------------------------------- |
| advisor     | Opus                   | Plans phases, writes specs, reviews, runs tests, commits, keeps the task list   |
| code-writer | Sonnet (medium effort) | Builds features from a spec, with tests                                         |
| bug-fixer   | Haiku (high effort)    | Fixes one contained bug given with its output; escalates after two failed tries |

## Toolchain (verified 2026-12-16)

- Node 22, pnpm 10.28 (`packageManager` pinned in root `package.json`).
- Pinned versions where `latest` is unsafe:
  - `typescript@5.9.x` (not 7.x: ecosystem tooling lags the native compiler).
  - `prisma@7.10.1`, `@prisma/client@7.10.1`, `@prisma/adapter-d1@7.10.1`, `@prisma/adapter-better-sqlite3@7.10.1` (npm `latest` for prisma is an 8.0 RC).
  - `@playwright/test@1.63.0`: must match the preinstalled Chromium at `/opt/pw-browsers`. Never run `playwright install`.
- Prisma 7 setup that works here: generator `provider = "prisma-client"` with `output` paths (a second generator with `runtime = "workerd"` for the Worker), `datasource db { provider = "sqlite" }` with no `url`, the URL in `prisma.config.ts`, and driver adapters at runtime (`@prisma/adapter-better-sqlite3` in Node, `@prisma/adapter-d1` in the Worker).

## Local database

- No database server: the API uses a SQLite file (`backend/data/dev.db`, from `pnpm --filter backend db:migrate`); tests create their own file in the temp folder.
- `better-sqlite3` is a native module built at install time (listed in `onlyBuiltDependencies`). If it is missing its binary, run `pnpm rebuild better-sqlite3`.
- Production is Cloudflare D1; `wrangler dev` uses a local D1 in `backend/.wrangler/state` (`d1:migrate:local`, `d1:seed --local`).
- D1 has no transactions: never rely on `prisma.$transaction` (see `backend/README.md`).

## Network

Package registries, GitHub and Google Fonts are reachable. Arbitrary hosts are not. Do not add dependencies that download binaries from other hosts at install time.

## Ownership

`frontend/` and `backend/` are separate packages. Do not edit the other package unless your spec says so. Root config files belong to the advisor.
