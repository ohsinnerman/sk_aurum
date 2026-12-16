# F5: intermittent hydration error #418 + Phase 8 doc follow-ups

Repo: /home/user/sk_aurum, branch main (do not switch). Do not commit.

## 1. Hydration error (React #418) — find the root cause and fix it

Symptom (from Phase 8): an uncaught React error #418 ("hydration failed because the server rendered text/HTML didn't match the client") appears on roughly 1 in 4 COLD production server starts (`next build && next start`, then Playwright a11y.spec.ts with 3 workers), on a varying public page each time. Never seen in 60 warm runs, 40 fresh-context runs, or under `next dev`. Server HTML looked deterministic. frontend/tests/e2e/a11y.spec.ts asserts no uncaught page errors, so it flakes CI.
Leads to check (not conclusions): anything rendered differently depending on time, randomness, `typeof window`, matchMedia, sessionStorage, Date/Intl formatting (timezone/locale differences between server and the browser, e.g. a footer year or a formatted date), the Preloader's head script and `html[data-preload]` (html has suppressHydrationWarning but children do not), useReducedMotion/useFinePointer/useLowPower initial values, the HeroBackdrop dynamic import, Zustand stores initialised from browser state, ISR regeneration on the first request after a cold start (the first request may serve a page rendered at build time while a background regeneration renders again: check `revalidate = 60` pages with fetches that fail without an API and whether the fallback data or any timestamp differs between build-time and runtime renders, e.g. `publishedAt` or `privacy.updatedAt` formatting).
Method: reproduce first (a loop of cold starts running the a11y spec or a small script that loads every route in fresh contexts right after `next start`, capturing console errors), then use a non-minified diagnosis: build with `NODE_ENV=production` but `next build --debug-prerender` or `--no-mangling` / `NEXT_TELEMETRY_DISABLED=1` and React's dev hydration diff where possible, or patch temporarily to log mismatches. Fix the root cause; do not hide it with suppressHydrationWarning unless the mismatch is genuinely unavoidable and harmless (then justify it in a comment). Keep the a11y assertion. Prove the fix with at least 12 consecutive cold-start runs without #418 (report the loop and results). If you cannot find it after a real attempt, report what you ruled out; do not loop forever.

## 2. Doc follow-ups (small, factual)

- docs/SECURITY.md: add a "Content Security Policy" section from frontend/next.config.ts (separate public and admin policies; script-src 'unsafe-inline' trade-off because statically generated pages cannot use per-request nonces and Next needs inline bootstrap scripts; JSON-LD is data not script; 'unsafe-eval' only in dev; Zod configured jitless to avoid eval; img/connect sources).
- docs/TESTING.md: correct the commands to the real scripts (`pnpm --filter frontend lhci`, `pnpm --filter frontend test:e2e:admin`), list the new suites (a11y, seo, security/CSP, integration), note the integration test waits 3.3 s because the API discards submissions under 3 s, note WebKit runs only in CI, and update counts: public e2e is 84 tests across chromium + mobile projects; backend 389 tests.
- docs/DEPLOYMENT.md: mention that the CSP image/connect sources derive from NEXT_PUBLIC_API_URL at build time, so a changed API origin needs a rebuild.

## Acceptance (paste results)

frontend lint (0 warnings), typecheck, test; public e2e chromium (`pnpm --filter frontend exec playwright test --project=chromium`); the cold-start loop results; `pnpm format:check`. Stop servers by PID. Report: root cause, fix, evidence, files changed.
