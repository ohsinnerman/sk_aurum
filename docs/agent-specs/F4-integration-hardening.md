# F4: integration and hardening (brief Phase 8) + CI completion

Repo: /home/user/sk_aurum, branch main (do not switch). Do not commit. A docs agent (D1) runs in parallel and owns all Markdown docs, README.md, CONTRIBUTING.md, render.yaml and scripts/smoke.sh; do not edit those.
You own: frontend/tests/**, frontend/playwright*.config.ts, frontend/lighthouserc.* (new), frontend/next.config.ts (headers only; keep the existing rewrite), frontend/src/app/opengraph-image.tsx, .github/workflows/ci.yml, and minimal fixes anywhere in frontend/src or backend/src needed to pass the checks below (list each fix and why in your report).

Read first: SK_AURUM_CLAUDE_CODE_PROMPT.md (Amendment 1 first, then sections 5.5, 6.5, 6.6, 7, 8.5, 13), docs/AGENT_HANDOFF.md, docs/PROJECT_STATUS.md, DESIGN.md, frontend/playwright.config.ts, frontend/playwright.admin.config.ts, frontend/tests/e2e/*, .github/workflows/ci.yml, backend/package.json scripts.
Local services: Postgres at postgresql://postgres@localhost:5432 (dbs skaurum, skaurum_test); if down: `su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pgdata -l /tmp/pgdata/log -o '-p 5432 -k /tmp' start"`. Playwright 1.63 with preinstalled Chromium only (never `playwright install`; WebKit is CI-only). Chrome binary for Lighthouse: /opt/pw-browsers/chromium (find the executable inside it).

## Tasks

1. Accessibility: add @axe-core/playwright; tests/e2e/a11y.spec.ts runs axe (wcag2a, wcag2aa, wcag21aa, wcag22aa) on all 14 public routes plus /admin/login, with reducedMotion "reduce" and the preloader skipped; zero serious/critical violations (fix the causes). Add a keyboard-only traversal test: Tab from the top of home reaches skip link, header links, menu button; menu opens with Enter, all 8 links reachable, Escape closes; contact form fully operable by keyboard.
2. SEO tests (tests/e2e/seo.spec.ts): every public route has a unique title and meta description, a canonical link, valid JSON-LD (parse every application/ld+json; Organization has name, founder, telephone, email, url and no address or logo); /sitemap.xml lists every public route including the six category pages; /robots.txt disallows /admin and /api; admin pages are noindex.
3. Real-API integration (add a project or spec to playwright.admin.config.ts, which already starts the real backend and frontend): submit the contact form for real and assert the enquiry row exists in the DB (psql) with emailFailed false under MAIL_PROVIDER=console, then delete it; submit careers interest likewise. Run it.
4. Security headers: in next.config.ts add a Content-Security-Policy for /admin/:path* (strict: default-src 'self'; img-src 'self' data: blob: plus the API/Cloudinary image hosts; script-src 'self' plus whatever Next needs, avoiding 'unsafe-eval' in production; frame-ancestors 'none') and a sensible CSP for the public site that still allows the fonts, images, inline JSON-LD (use a nonce or hash if needed, or document the 'unsafe-inline' trade-off for styles only). Verify no CSP console errors on home, a category page, contact and admin login in the production build.
5. Performance: build with NEXT_PUBLIC_API_URL unset, run Lighthouse CI (@lhci/cli) in mobile mode against home, /products, /products/electronics, /contact on `next start`. Budgets from the brief: Performance >= 90, Accessibility >= 95, Best Practices >= 95, SEO >= 95; LCP < 2.5s, CLS < 0.05 (INP is field-only; report TBT). Fix what fails (bundle splitting, lazy loading, image sizes, font loading, preloader not delaying LCP). Commit-ready lighthouserc with those assertions. Note: the container is slower than CI; report raw scores honestly and say whether failures are environmental.
6. OG image: load Cormorant Garamond explicitly (fetch the font file from Google Fonts at build or bundle a TTF/WOFF via @fontsource) so the title renders in the serif, not a fallback sans. Screenshot /opengraph-image to verify.
7. Overflow: extend the existing overflow test to include admin login at 360px.
8. CI (.github/workflows/ci.yml): replace the skeleton with the real pipeline: install -> format check -> lint -> typecheck -> backend test:coverage with the postgres service (DATABASE_URL_TEST set) -> frontend unit tests -> build both -> public e2e (chromium + webkit + mobile projects; install browsers with --with-deps in CI) -> admin/integration e2e (postgres service, migrate + seed, backend/.env equivalents via env, MAIL_PROVIDER=console, STORAGE_PROVIDER=local) -> Lighthouse CI -> upload coverage, playwright-report and lhci reports as artifacts. Validate YAML parses. Keep secrets as obvious CI placeholders only.

## Acceptance (paste results)

- frontend lint/typecheck/test pass; backend lint/typecheck/test:coverage pass (if you changed backend).
- Public e2e (chromium) incl. a11y + seo specs pass; admin/integration e2e pass.
- Lighthouse scores per URL (raw numbers) and which budgets pass.
- No CSP console errors on the four pages.
- `pnpm format:check` passes. Stop every server you started by PID.
  Report: files changed (grouped), each source fix and why, command results, Lighthouse table, CSP decisions, anything left for Phase 10.
