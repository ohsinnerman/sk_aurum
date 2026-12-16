# Project status and resume notes

Last updated: 2026-12-16, at release `v0.1.0`. Read this first when resuming in a new session.

## How the work is run

- Advisor (Opus) plans, writes specs, reviews, runs checks, commits. Code writer (Sonnet, medium effort) builds. Bug fixer (Haiku, high effort) fixes single failures. Roles: `.claude/agents/*.md`. Environment facts: `docs/AGENT_HANDOFF.md`. Every agent prompt is saved in `docs/agent-specs/` so it can be relaunched.
- Source of truth: `SK_AURUM_CLAUDE_CODE_PROMPT.md`. **Amendment 1 at its top overrides the rest: the site is all white** (black only for text and hairlines, gold as accent, gold text in deep gold only).
- Design system: `DESIGN.md`. API shapes: `docs/API_CONTRACT.md`.

## Released: v0.1.0 (all on `main`, CI green on every job)

| Phase | What                                                                                                                      | Evidence                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 1     | Monorepo, tooling, design docs                                                                                            | format and lint gates                                       |
| 2-3   | Frontend foundation, motion components, all-white retheme                                                                 | contrast test guards every text pair                        |
| 4     | All 8 public pages + 6 category pages                                                                                     | 214 unit tests                                              |
| 5-6   | Backend: Fastify, Prisma 7, public + admin API, auth, media pipeline, retention                                           | 389 tests, ~98% line coverage                               |
| 7     | Admin panel, same-origin `/api/v1` rewrite, `/api/revalidate`                                                             | admin e2e against the real API                              |
| 8     | axe on every page, keyboard, SEO, CSP, real-API integration, Lighthouse, full CI                                          | Lighthouse mobile: Perf 93-99, A11y 96-100, BP 100, SEO 100 |
| 9     | README and all docs, `scripts/smoke.sh`                                                                                   | smoke script 19/19 locally                                  |
| fixes | Proxy-trust rate-limit bypass (hop count), intermittent hydration #418 (explicit `<head>` removed), CI integration config | regression tests; 15 clean cold starts                      |

## Not done / waiting on someone

- **Deployment** (Phase 10): not deployed. Everything runs on Cloudflare (Free plan): site and API Workers, D1 database, R2 photos; Resend for mail. Steps in `docs/DEPLOYMENT.md`. Needs the owner's accounts.
- **Backend on Vercel**: dropped (the API runs on Cloudflare Workers). Branch `wip/vercel-backend` is obsolete.
- **Client assets**: `docs/CLIENT_ASSETS_NEEDED.md` (logo, product photos, socials, founder photo and bio, address/GST/CIN after incorporation, lawyer review of the privacy policy draft).
- **Database**: Cloudflare D1, as the employer requested (Neon/Postgres support removed).
- **Known limits**: captcha not wired (`CAPTCHA_PROVIDER` reserved); rate limits are in memory per Worker instance; crop-before-upload not built; D1 has no transactions (the code is written for it); PBKDF2 instead of Argon2id (accepted, see `docs/SECURITY.md`).
- **Dependabot PRs** bumping GitHub Actions versions are open and unreviewed.

## How to resume

1. Pull `main`. For local work: `pnpm --filter backend db:migrate && pnpm --filter backend db:seed` (SQLite file, no server); see `docs/AGENT_HANDOFF.md`.
2. Verify: `pnpm --filter backend lint typecheck`, `DATABASE_URL_TEST=... pnpm --filter backend test:coverage`, `pnpm --filter frontend lint typecheck test build`, `pnpm format:check`.
3. Deployment: `docs/DEPLOYMENT.md` (the owner deploys).
