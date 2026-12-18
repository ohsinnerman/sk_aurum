# Testing

What is tested, how to run each suite, and what the targets are. Every command here is run from the repository root unless it says otherwise.

> **Counts "at the time of v0.1.0".** Backend **389 tests**, about **98% line coverage** (97.99% when this was last run). Frontend **214 unit tests** in 32 files. Public Playwright suite: **84 tests** (42 on `chromium` plus the same 42 on `mobile`; WebKit adds a third copy in CI). The admin end-to-end flow passes against the real API. These numbers are a snapshot: re-run the commands to get today's, and update this paragraph when they change.

## Strategy

The brief asks for everything to be tested, in layers that fail for different reasons:

| Layer               | Question it answers                                                                 | Speed          | Where it runs                                    |
| ------------------- | ----------------------------------------------------------------------------------- | -------------- | ------------------------------------------------ |
| Backend unit        | Does this function or service behave (hashing, sanitising, tokens, mailers)?        | seconds        | `pnpm --filter backend test`                     |
| Backend integration | Does every endpoint behave over real HTTP and a real SQLite database (D1's engine)? | under a minute | same command (`fastify.inject`)                  |
| Backend security    | Do injection, XSS, CSRF, lockout, upload spoofing and similar attacks fail?         | included       | `backend/tests/security`                         |
| Backend contract    | Do responses match the OpenAPI schema, and does the frontend match the API?         | included       | `backend/tests/contract`                         |
| Frontend unit       | Do components, forms, hooks and utilities work (also with animation off)?           | seconds        | `pnpm --filter frontend test`                    |
| Public e2e          | Does the real built site work in a real browser?                                    | minutes        | Playwright, chromium (+ WebKit and mobile in CI) |
| Admin e2e           | Does login, edit, upload and publish work against the real API?                     | minutes        | Playwright with its own config                   |
| Accessibility       | Zero serious or critical axe violations; keyboard-only use works                    | minutes        | Playwright + axe                                 |
| Performance         | Do Lighthouse scores and Core Web Vitals stay within budget?                        | minutes        | Lighthouse CI                                    |

Principles: tests hit a **real SQLite database** (the engine Cloudflare D1 runs), not mocks, because the interesting bugs are in queries and constraints; like D1, no code path depends on transactions; the mailer, storage and clock are injected and replaced by in-memory fakes; motion components are tested for **behaviour with animation disabled** (the reduced-motion path), never for pixels.

## Prerequisites

| Need                | How                                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Install             | `pnpm install`                                                                                                                                                                                                                                    |
| Test database       | Nothing to set up: `tests/global-setup.ts` recreates a SQLite file in the system temp folder from `backend/migrations/*.sql` on every run. Override the path with `DATABASE_URL_TEST=file:/path/to/test.db`; **the suite wipes it**               |
| Playwright browsers | CI installs them (`playwright install --with-deps chromium webkit`). On the build machine for this project a Chromium is preinstalled and `playwright install` must not be run (see [AGENT_HANDOFF.md](AGENT_HANDOFF.md)). WebKit runs only in CI |

## Backend

```bash
pnpm --filter backend lint
pnpm --filter backend typecheck
pnpm --filter backend test                # all suites
pnpm --filter backend test:coverage       # same, with coverage and thresholds
pnpm --filter backend test:lite           # same suite on fastify-lite (the API Worker's core)
```

The Worker itself (real workerd runtime, local D1) is checked by hand with `pnpm --filter backend cf:dev` after
`d1:migrate:local` and `d1:seed --local`.

All backend test files share one database, so Vitest runs them one after another (`fileParallelism: false`). A full run with coverage took about 45 seconds when this was written.

| Suite       | Location                                                             | What it covers                                                                                                                                                                                                                                                                               |
| ----------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit        | `src/lib/*.test.ts`, `src/config/env.test.ts`, `prisma/seed.test.ts` | Password hashing and strength rules, sanitiser, antispam, CSV escaping, pagination, reorder, mailer and storage adapters, environment validation (fail-fast and production secret rules), the seed (idempotent, never overwrites by default)                                                 |
| Integration | `src/modules/*/*.test.ts`                                            | Every endpoint through `fastify.inject` against the real test database: happy path, validation failure, auth and permission failure, pagination, idempotency, resilience (mail failure still stores the enquiry; storage failure returns a clean error; database down fails `/health/ready`) |
| Security    | `tests/security/security.test.ts`                                    | SQL and NoSQL injection payloads, XSS payloads in text fields, oversized bodies, MIME spoofing on uploads, brute-force lockout, CSRF rejection, CORS from a disallowed origin, JWT tampering and expiry, rate-limit enforcement, honeypot                                                    |
| Contract    | `tests/contract/*.test.ts`                                           | Responses validate against the OpenAPI schema; the frontend's Zod form schemas match the API's; `frontend/src/content/fallback.json` equals a fresh export from the seed (run `pnpm --filter backend fallback:export` when it fails)                                                         |
| Retention   | `src/jobs/retention.test.ts`                                         | The privacy job deletes only what it should and records counts                                                                                                                                                                                                                               |

**Coverage targets** (enforced by `backend/vitest.config.ts`; the run fails below them):

| Scope                                                                                                                                                       | Line coverage |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Whole backend (excluding generated code, test utilities, `server.ts`, CLIs)                                                                                 | at least 85%  |
| `src/modules/auth/**`, `lib/sanitize.ts`, `lib/password.ts`, `lib/antispam.ts`, `lib/reorder.ts`, `lib/csv.ts`, `modules/*/*.schemas.ts`, `content.keys.ts` | 100%          |

Reports are written to `backend/coverage` (a text summary in the terminal, `lcov` for tools).

## Frontend unit and component tests

```bash
pnpm --filter frontend lint
pnpm --filter frontend typecheck
pnpm --filter frontend test               # Vitest + React Testing Library, jsdom
pnpm --filter frontend test:watch         # while developing
```

Covers forms (validation messages, success and error states), the menu overlay (focus trap, Escape), the lightbox (keyboard), hooks such as `useReducedMotion`, the API client and its fallback behaviour, SEO helpers, the admin API wrapper and, notably, **colour contrast of the design-token pairs** (`src/styles/contrast.test.ts`), which is what keeps the white theme from silently regressing into low-contrast gold text.

## Public end-to-end tests (Playwright)

```bash
pnpm --filter frontend test:e2e                          # all projects in playwright.config.ts
pnpm --filter frontend exec playwright test --project=chromium
pnpm --filter frontend exec playwright show-report       # open the HTML report
```

`frontend/playwright.config.ts` builds and starts the production site on port 3000 (`pnpm build && pnpm start`), reuses a server that is already running when not in CI, and runs three projects: `chromium`, `webkit` (CI only here) and `mobile` (Pixel 7). It deliberately ignores `admin.spec.ts`. The public suite does not need the API: pages render from the bundled fallback copy and the form endpoints are mocked.

| Spec                          | Covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/e2e/site.spec.ts`      | Every route returns 200 with a unique title and one `h1`; unknown URLs show the 404 page; the menu opens, lists every page and every link resolves; the products filter and `?category=` deep link; the lightbox; prefilled WhatsApp links; the contact form (validation, honeypot empty, numeric `startedAt`, rate-limited error keeps the entries); `tel:`, `mailto:` and WhatsApp links; the privacy page table of contents and draft notice; **no horizontal overflow at 360, 768 and 1280 px** |
| `tests/e2e/preloader.spec.ts` | The preloader plays once per session and is skipped on return and with reduced motion                                                                                                                                                                                                                                                                                                                                                                                                               |
| `tests/e2e/a11y.spec.ts`      | `@axe-core/playwright` (WCAG 2.0, 2.1 and 2.2 A and AA rules) on every public route and the admin login with reduced motion on: **zero serious or critical violations**; a keyboard-only traversal (skip link, header links, menu by keyboard, all eight links reachable, Escape closes, the contact form fully operable)                                                                                                                                                                           |
| `tests/e2e/security.spec.ts`  | The home page, a category page, the contact page and the admin login send a Content Security Policy and the browser reports no CSP violations; the admin policy is separate (same-origin connections only) and the public one allows Cloudinary images (see [SECURITY.md](SECURITY.md#content-security-policy))                                                                                                                                                                                     |
| `tests/e2e/seo.spec.ts`       | Unique title and description per page, a canonical link, valid JSON-LD (Organization without an invented address or logo), a sitemap listing every public route including the six category pages, `robots.txt` disallowing `/admin` and `/api`, admin pages `noindex`                                                                                                                                                                                                                               |

`tests/e2e/integration.spec.ts` and `tests/e2e/admin.spec.ts` are excluded here and run only under the admin config below. The route list lives in `tests/e2e/routes.ts` (14 public routes). Add a page there and every suite covers it.

WebKit runs only in CI (`playwright install --with-deps chromium webkit`); the build machine has Chromium only, so run `--project=chromium` and `--project=mobile` locally.

## Admin and integration end-to-end

The admin panel needs a real API and database, so it has its own config that starts both:

```bash
# backend/.env present; local database migrated and seeded (db:migrate, db:seed)
pnpm --filter frontend test:e2e:admin
```

`frontend/playwright.admin.config.ts` starts the backend (`tsx src/server.ts`, port 4000) and the production frontend (port 3000) with `API_URL` pointing at it and a fixed throwaway `REVALIDATE_SECRET`, runs a single worker on chromium, and sets `ADMIN_E2E=1` (without it `admin.spec.ts` skips itself). The flow tested: **log in, edit the tagline, upload an image with alt text, publish, log out**, which exercises cookies, CSRF, the rewrite proxy, the media pipeline and the revalidation webhook together. Because it starts servers on 3000 and 4000, stop anything already using those ports first, or the config will reuse it.

`tests/e2e/admin-pages.spec.ts` walks every admin page as the Owner (desktop and phone) and as an Editor the Owner creates in the Users page: every page must open without browser errors, and Settings, Users and Audit must refuse the Editor in the UI and in the API (403). The config raises `RATE_LIMIT_GLOBAL_MAX` for its backend because the walk makes more requests per minute than a person would.

`tests/e2e/integration.spec.ts` also runs under this config: it submits the public contact and careers forms against the real API and checks the rows in the database (mail provider `console`, so no real mail is sent). It waits 3.3 seconds before each submit because the API silently discards submissions made less than 3 seconds after the form rendered (anti-spam), so a faster test would pass the browser step and then find no row.

## Accessibility and keyboard checks

Automated checks are in `a11y.spec.ts` (above). Automation catches roughly a third of accessibility problems, so before a release also do this by hand: tab through every page with the keyboard only, zoom to 200%, and try a screen reader on the contact form. Check the reduced-motion path by enabling "reduce motion" in the operating system: every page must be complete and readable with no animation. The design rules (contrast pairs, deep gold for gold text) are in [DESIGN.md](../DESIGN.md).

## Lighthouse (performance budgets)

Lighthouse CI runs against the production build (`next start`) in mobile mode on the home page, `/products`, one category page and `/contact`. Budgets from the brief:

| Category       | Budget      |
| -------------- | ----------- |
| Performance    | at least 90 |
| Accessibility  | at least 95 |
| Best Practices | at least 95 |
| SEO            | at least 95 |
| LCP            | under 2.5 s |
| CLS            | under 0.05  |

INP can only be measured in the field, so total blocking time is reported instead. Run it with `pnpm --filter frontend lhci` after `pnpm build` (configuration in `frontend/lighthouserc.js`). Scores on a slow shared machine are lower than in CI; compare like with like, and treat a single dip as noise until it repeats.

## Formatting and static checks

```bash
pnpm format:check      # Prettier, whole repository
pnpm lint              # ESLint in both packages (the frontend allows zero warnings)
pnpm typecheck         # tsc --noEmit in both packages
bash -n scripts/smoke.sh
node scripts/openapi-to-md.mjs --check    # docs/API.md matches backend/openapi.json
```

A Husky pre-commit hook runs Prettier on staged files.

## Post-deploy smoke test

`scripts/smoke.sh` is not part of CI; it checks a **deployed** site and API (health, content, the six categories, sitemap, robots, the revalidate endpoint rejecting unauthenticated calls). Usage is in [DEPLOYMENT.md](DEPLOYMENT.md).

## Acceptance (UAT) and security checks against a deployment

Both are read-only and safe against production; neither is part of CI. Results of the first run are in
[UAT_SECURITY_REPORT.md](UAT_SECURITY_REPORT.md).

```bash
# Browser acceptance run, desktop and phone: the public e2e suites plus tests/uat/live.uat.ts
# (every page, every link, browser errors, broken images, live API data, the admin gate).
UAT_BASE_URL=https://<site> UAT_API_URL=https://<api> pnpm --filter frontend test:uat

# Basic attacks from outside: headers, HTTPS, CORS, admin routes without a session, forged JWTs and CSRF,
# login injection and brute force (made-up accounts only), injection and oversized bodies, exposed files,
# the revalidate endpoint, and (with --media) the public photo bucket.
pnpm security:check https://<site> https://<api> --media https://<public media origin>
```

The brute-force check needs a machine whose public IP stays the same between requests; on a network that rotates
addresses it reports "skip" instead of a false failure.

## CI mapping

`.github/workflows/ci.yml` runs on every push and pull request to `main`. `main` should be protected so that CI must pass before merging.

| CI job                                                | Local equivalent                                                                     |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Install, format, lint, typecheck                      | `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck` |
| Backend tests (SQLite), then the same on fastify-lite | `pnpm --filter backend test:coverage`, `pnpm --filter backend test:lite`             |
| Frontend unit tests                                   | `pnpm --filter frontend test`                                                        |
| Build both packages and both Worker bundles           | `pnpm build`, `pnpm --filter frontend cf:build`, `pnpm --filter backend cf:build`    |
| Public e2e (chromium, WebKit, mobile) and axe         | `pnpm --filter frontend test:e2e` (the HTML report is uploaded as an artifact)       |
| Admin and integration e2e                             | `pnpm --filter frontend test:e2e:admin`                                              |
| Lighthouse CI                                         | `pnpm --filter frontend lhci` (reports uploaded as artifacts)                        |

If a job fails in CI but passes locally, the usual causes are a different Node version (use `.nvmrc`), a stale database, a missing environment variable, or WebKit behaviour that cannot be reproduced on the build machine.
