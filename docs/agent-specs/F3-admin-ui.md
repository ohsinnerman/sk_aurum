# F3: SK AURUM admin panel (brief Phase 7) + revalidation route

Repo: /home/user/sk_aurum, branch main (do not switch). Do not commit. Another agent (F2) is building the public pages in frontend/src at the same time. To avoid collisions you own ONLY:

- frontend/src/app/admin/** (route group with its own layout; NOT inside (site), so the public header/preloader/cursor/Lenis do not load)
- frontend/src/components/admin/**, frontend/src/lib/admin/**
- frontend/src/app/api/revalidate/route.ts
- frontend/next.config.ts: ONLY add the rewrite described below; change nothing else in it
- frontend/tests/e2e/admin.spec.ts
  You may READ and import anything else (ui components, tokens, schemas, Markdown renderer) but must not edit files outside the list. If you need a new dependency, prefer none; if unavoidable, add it with `pnpm --filter frontend add` and say so in your report.

## Read first

SK_AURUM_CLAUDE_CODE_PROMPT.md: AMENDMENT 1 (white theme; the admin follows it), sections 8.4, 8.5, 9 (all), 13.2. docs/AGENT_HANDOFF.md, DESIGN.md, docs/API_CONTRACT.md. Admin API: backend/openapi.json (generated; authoritative request/response schemas for every /api/v1/admin/* route) and backend/src/modules/auth/ (cookie names ska_at, ska_rt, ska_csrf; CSRF header x-csrf-token on POST/PUT/PATCH/DELETE; login checks the Origin header).

## Architecture decision (advisor)

Admin auth uses SameSite=Lax cookies, which browsers do not send cross-site, and in production the site (Vercel) and API (another host) are on different domains. So the admin talks to the API SAME-ORIGIN through a Next.js rewrite: in next.config.ts add `async rewrites()` mapping `/api/v1/:path*` to `${process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL}/api/v1/:path*`, only when that URL is set. The admin client always calls relative `/api/v1/admin/...` with `credentials: "same-origin"`. Document in a comment why. (The backend's CORS_ORIGINS must include the site origin for the login Origin check; note this for the deployment docs in your report.) Add `API_URL` (server-only, optional, defaults to NEXT_PUBLIC_API_URL) to frontend/.env.example is NOT in your file list: report it instead.

## Build

- `lib/admin/api.ts`: typed fetch wrapper: JSON, reads ska_csrf from document.cookie and sends x-csrf-token on writes, on 401 tries POST /api/v1/admin/auth/refresh once then retries, else redirects to /admin/login; maps the error envelope { error: { code, message, details } } to typed errors. TanStack Query hooks per resource.
- Admin layout: light theme per DESIGN.md (white/ivory, ink text, gold-500 accents, hairlines), simple and calm, `robots: { index: false, follow: false }` metadata, a skip link, a sidebar (collapsible to a top bar + menu on mobile) with: Dashboard, Content, Categories, Items, Media, Enquiries, Careers, Settings (OWNER only), Users (OWNER only), Audit (OWNER only); header with the user email, role, Publish button, last published time, and Log out. Auth guard: client-side check via GET /admin/me; unauthenticated -> /admin/login.
- `/admin/login`: email + password, accessible errors, lockout and rate-limit messages from the API shown plainly; no "remember me".
- Dashboard: counts of NEW enquiries, recent enquiries, quick links, last published time, a visible note when privacy policy is still a draft ("Draft only. To be reviewed by a qualified lawyer, including alignment with India's Digital Personal Data Protection Act, 2023.").
- Content: list of every content key grouped by page (Home, About, Vision & Mission, Why Choose, Future Plans, Founder, Careers, Privacy); editor per key by value type: string -> Markdown textarea with live preview (reuse the public Markdown renderer), string[] -> list editor (add/remove/reorder), steps -> repeatable title/body editor. Unsaved-changes guard. Privacy key shows the legal-review warning.
- Categories: table with publish toggle, edit form (name, description, iconKey select of the six, seoTitle, seoDescription), reorder (drag and drop via native HTML5 DnD with keyboard alternative up/down buttons), gallery manager.
- Items: per-category list, CRUD, publish/unpublish, reorder, gallery manager. No price/stock fields.
- Media: upload (drag-drop zone + file input; jpeg/png/webp/avif, max 5 MB checked client-side too; alt text REQUIRED before upload; optional crop: simple aspect presets using a canvas crop before upload is a stretch goal, skip if time is short and say so), grid of media with alt edit, delete with confirm, attach to category/item, reorder within a gallery.
- Enquiries: paginated table, status filter, search, status change, detail drawer, Export CSV (download), Retry failed emails, Delete by email (OWNER, typed confirmation).
- Careers: openings CRUD (isActive toggle), interests table + CSV export.
- Settings (OWNER): phone, email, WhatsApp number (digits), social URLs, companySuffix with a note "Leave empty until incorporation is complete", analytics toggle.
- Users (OWNER): list, create EDITOR, delete (not self). Audit (OWNER): paginated log.
- Publish: POST /admin/publish, toast result: success, or "Saved, but the website could not be refreshed: <error>".
- `src/app/api/revalidate/route.ts` (POST): checks header x-revalidate-secret equals process.env.REVALIDATE_SECRET using a constant-time compare (reject if the env is unset), body { tags: string[] } (allow-list "content","categories","openings"), calls revalidateTag for each and revalidatePath("/", "layout"), returns { revalidated: true, now }. 401 on bad secret, 400 on bad body. Make sure the public api-client fetchers use those tag names (read src/lib/api-client.ts; if the tags differ, report the mismatch rather than editing it).
- Accessibility: every control labelled, focus visible, tables with proper headers, dialogs focus-trapped, toasts announced, 44px targets, usable at 390px wide.

## Tests

- Vitest + RTL: api wrapper (CSRF header on writes, refresh-then-retry on 401, redirect on second 401, error mapping), login form, content editor value-type switching and validation, media upload validation (alt required, type/size rejected), revalidate route (good secret, bad secret, missing env, bad tags).
- frontend/tests/e2e/admin.spec.ts (Playwright, chromium): run against the real backend: the spec's beforeAll creates an admin via `ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm --filter backend admin:create` (unique email per run) and deletes it in afterAll via psql or an OWNER API call; flow: login -> edit the home hero tagline -> save -> upload a small generated PNG with alt text -> publish -> log out. Make the webServer config start both the backend (port 4000, with backend/.env) and the frontend (port 3000, API_URL=http://localhost:4000) only for this spec (a separate Playwright project or config file `playwright.admin.config.ts`), so the public e2e suite stays API-free. Local Postgres: postgresql://postgres@localhost:5432/skaurum (running). Restore the tagline afterwards.

## Acceptance (paste results)

- frontend lint (0 warnings), typecheck, test pass; build passes with NEXT_PUBLIC_API_URL unset AND with it set to http://localhost:4000.
- The admin e2e passes on chromium.
- `pnpm exec prettier --check` on your files passes.
- Screenshots 1440x900 and 390x844 (dsf 1) of /admin/login, dashboard, content editor (with preview), media manager, enquiries -> /tmp/claude-0/s/068856161007/scratchpad/f3-*.png. Look at each and fix anything broken or ugly. Stop every server you started, by PID.
  Report: files (grouped), command results, screenshot notes, deviations, and the deployment notes (API_URL, CORS_ORIGINS, REVALIDATE_SECRET) for Phase 9 docs.
