# Project status and resume notes

Last updated: 2026-12-16. Read this first when resuming in a new session.

## How the work is run

- Advisor (Opus) plans, writes specs, reviews, runs checks, commits. Code writer (Sonnet, medium effort) builds. Bug fixer (Haiku, high effort) fixes single failures. Roles: `.claude/agents/*.md`. Environment facts: `docs/AGENT_HANDOFF.md`.
- Source of truth: `SK_AURUM_CLAUDE_CODE_PROMPT.md`. **Amendment 1 at its top overrides the rest: the site is all white** (black only for text and hairlines, gold as accent, gold text in deep gold only).
- Design system: `DESIGN.md` (white). API shapes: `docs/API_CONTRACT.md`.

## Done and on `main`

| Phase | What                                                                                                                 | Checks                  |
| ----- | -------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| 1     | Monorepo, tooling, CI skeleton, env examples, design docs                                                            | format passes           |
| 5     | Backend foundation: Fastify, Prisma 7 schema + init migration, plugins, health, seed, Dockerfile                     | 84 tests, 93% lines     |
| 6     | Backend features: public API, auth, admin API, media pipeline, retention, contract + security tests (commit 0055b9b) | 375 tests, 98% lines    |
| 2-3   | Frontend foundation + core motion components, then retheme to all white                                              | 116 tests, build passes |

## In progress when this file was written (unfinished, NOT on `main`)

Snapshot on branch `wip/f2-b2-snapshot`. Full relaunch prompts: `docs/agent-specs/` (see its README).

### B2: backend features (brief Phase 6) — DONE, on main as 0055b9b

Owns `backend/` plus `frontend/src/content/fallback.json`. Scope:

- Public: GET /content, /categories, /categories/:slug (ETag, Cache-Control, LRU), GET /careers/openings, POST /careers/interest, POST /enquiries (honeypot, <3s discard, Idempotency-Key, 5/hour/IP, owner email + optional ack, `emailFailed` on mail failure).
- Auth: Argon2id, lockout after 5, JWT access cookie `ska_at`, rotating refresh `ska_rt` with family reuse detection, double-submit CSRF (`ska_csrf` cookie + `x-csrf-token` header), roles OWNER/EDITOR, `admin:create` CLI.
- Admin: content, categories, items, media upload (magic-byte sniff, sharp re-encode, EXIF strip, variants, blur), enquiries (filter, CSV with formula-injection guard, delete-by-email, retry email), careers, settings, publish (calls frontend `/api/revalidate` with `x-revalidate-secret`), users, audit.
- Retention job, `openapi:export`, security test suite, coverage 85% global and 100% on auth.
- Copy decision: seed (`backend/prisma/seed-data.ts`) is canonical. futurePlans.steps titles "E-commerce platform", "Expanded product range", "Employment opportunities", "Nationwide reach" with short "We aim to ..." bodies; founder.bio = "Sumanth Kumar M founded SK AURUM, an emerging Indian consumer products brand. The aim is to bring a wide variety of quality products together under one trusted brand, with a focus on affordability, customer satisfaction and innovation."; keep seed careers.intro and privacy.body. `fallback:export` regenerates fallback.json; contract tests fail on drift and on form-schema mismatch.

### F2: public pages on the white theme (brief Phase 4)

Owns `frontend/src/` except fallback.json. Scope: HeroBackdrop (gold light on white), CategoryPanel, HorizontalScrollGallery, ValueCard, Timeline, Lightbox, ContactTiles, ContactForm, CareersInterestForm, TableOfContents, SignatureSVG, Markdown; all 8 pages + `/products/[slug]`; polished 404/error; unit tests; Playwright e2e (chromium locally). White-theme rules are listed in DESIGN.md (and contrast.test.ts guards them).

## How to resume

1. `git fetch origin wip/f2-b2-snapshot` and inspect `git diff main..origin/wip/f2-b2-snapshot --stat`. Decide per package: keep and finish, or rebuild from the scope above.
2. Verify: `pnpm --filter backend lint typecheck`, `DATABASE_URL_TEST=... pnpm --filter backend test:coverage`, `pnpm --filter frontend lint typecheck test build`, `pnpm format:check`.
3. Commit each package to `main` only when its checks pass (backend and frontend together if the lockfile mixes both).

## Remaining phases

- Phase 7: admin UI under `/admin` (light theme) built from the B2 admin endpoints and `/docs/json`.
- Phase 8: ISR revalidate route + webhook, full e2e (admin flow), axe on every page, Lighthouse budgets, overflow checks, cross-browser.
- Phase 9: docs (README, ARCHITECTURE, API, DEPLOYMENT, SECURITY, TESTING, CLIENT_ASSETS_NEEDED, ADMIN_GUIDE, ROADMAP, CONTRIBUTING), full CI incl. Lighthouse.
- Phase 10: Vercel (a Vercel MCP is available in the original session), API host prep (Render + Neon), `scripts/smoke.sh`, tag `v0.1.0`, final report.

## Known follow-ups

- OG image title renders in a fallback sans font; load Cormorant explicitly in `opengraph-image.tsx`.
- Local Postgres here lives in `/tmp/pgdata` and does not survive a new container; start one with `docker compose up -d db` or see AGENT_HANDOFF.md.
