# B2: SK AURUM backend features (brief Phase 6)

Repo: /home/user/sk_aurum, branch main (do not switch). You own backend/ and, for section F only, frontend/src/content/fallback.json plus new contract test files. Another agent builds frontend pages in parallel; touch no other frontend file, docs/ or root config. Do not commit.

Read first: docs/AGENT_HANDOFF.md, docs/API_CONTRACT.md, backend/README.md, backend/src/modules/README.md, SK_AURUM_CLAUDE_CODE_PROMPT.md sections 2, 8, 9, 13.1. Skim backend/src/{app.ts,routes.ts,config/env.ts}, plugins/, lib/ (errors, sanitize, pagination, hash, mailer/, storage/), prisma/schema.prisma, prisma/seed-data.ts, src/test-utils/app.ts, and the health module (template). Layering: routes -> service -> repository; zod schemas in *.schemas.ts via the type provider so OpenAPI is generated; no Prisma in routes.
Known from B1: @fastify/multipart not registered yet (yours, 5 MB/file); enquiryRateLimit() and loginRateLimit() exist; IdempotencyRecord exists; admin:create is a stub at src/cli/admin-create.ts; test DB postgresql://postgres@localhost:5432/skaurum_test.

## A. Public modules (match docs/API_CONTRACT.md exactly)

- content: GET /api/v1/content -> {blocks, settings, publishedAt}. Cache-Control public max-age=60 stale-while-revalidate=300, weak ETag + 304, LRU invalidated on any admin write.
- categories: GET /categories (published, ordered, coverImage = first media), GET /categories/:slug (published items, ordered media) or 404. Same caching.
- careers: GET /careers/openings (active, newest first); POST /careers/interest (sanitise; honeypot or <3s -> 201 fake id, nothing stored; 5/hour/IP; ipHash; owner email; record kept if mail fails).
- enquiries: POST /enquiries: validate, strip HTML, categorySlug -> categoryId (unknown -> 400 on categorySlug), honeypot/too-fast -> 201 fake id; Idempotency-Key replay within 24h returns original, same key + different body -> 409; 5/hour/IP; store ipHash + UA; owner notification (escaped text + simple HTML) and ack if consentAck; mail failure -> saved with emailFailed=true, emailAttempts++, still 201; mail must not block long.

## B. Auth

Argon2id. POST /admin/auth/login: dummy-hash verify on unknown email; failedAttempts++, 5 failures -> locked 15 min (generic 401, audited); loginRateLimit 5/15min per IP+email. Success: JWT access 15m HS256 (JWT_ACCESS_SECRET; jose or @fastify/jwt) in httpOnly cookie ska_at (Secure per COOKIE_SECURE, SameSite=Lax, path /); rotating refresh (32 random bytes, sha256 stored, familyId) in httpOnly ska_rt (path /api/v1/admin/auth); double-submit CSRF: non-httpOnly ska_csrf (HMAC with CSRF_SECRET, session-bound) echoed in header x-csrf-token on POST/PUT/PATCH/DELETE, else 403 code CSRF. Login exempt from CSRF but checks Origin vs CORS_ORIGINS. POST refresh rotates (old revoked, replacedById); reuse of revoked token revokes the family -> 401. POST logout revokes + clears. GET /admin/me -> {id,email,role}. requireAuth, requireRole("OWNER"): EDITOR edits content/catalogue/media/careers; only OWNER changes settings, deletes enquiries/users. Tampered/expired/wrong-secret JWT -> 401. admin:create CLI: interactive hidden prompt or ADMIN_EMAIL/ADMIN_PASSWORD env; password min 12 and not one char class; creates OWNER; refuses existing email unless --reset-password; no default credentials.

## C. Admin endpoints (/api/v1/admin, requireAuth + CSRF on writes, audit-logged with diff)

- content: GET /admin/content; GET/PUT /admin/content/:key (contract keys only; type-checked per key; Markdown with raw HTML stripped).
- categories: list incl. unpublished, create, update (name, description, iconKey enum, seo, isPublished), delete (409 if items), PUT /admin/categories/order {ids}.
- items: CRUD /admin/items with categoryId, publish, reorder within category. priceInPaise/sku not exposed.
- media: POST /admin/media multipart "file" + required "alt" + optional categoryId/itemId; 5 MB; jpeg/png/webp/avif by MAGIC BYTES only; sharp rotate then strip metadata, max 2400px, store webp via StorageProvider with random names, variants 640/1280/2400 in `variants`, width/height/bytes, 16px webp blurDataUrl. Storage failure -> clean error envelope, nothing persisted. PATCH /admin/media/:id (alt), PUT gallery order endpoints, DELETE /admin/media/:id (deletes from storage). Serve local files at /uploads/* via @fastify/static with long cache (STORAGE_PROVIDER=local only).
- enquiries: GET (page/pageSize, status filter, q on name/email, newest first), PATCH :id {status}, GET export.csv (escaping + prefix ' for cells starting = + - @), DELETE /admin/enquiries/by-email {email} (OWNER; also CareerInterest), POST /admin/enquiries/retry-email.
- careers: CRUD /admin/careers/openings; GET /admin/careers/interests (paginated) + export.csv.
- settings: GET/PUT /admin/settings (OWNER): phone, email, whatsappNumber digits, socials https or "", companySuffix max 40, analyticsEnabled.
- publish: POST /admin/publish: set lastPublishedAt, clear LRU, POST FRONTEND_REVALIDATE_URL with header x-revalidate-secret and {tags:["content","categories","openings"]} (5s timeout); return {publishedAt, revalidated, error?}; failure reported not thrown.
- users (OWNER): list, create EDITOR with password, delete (not self, not last OWNER).
- audit: GET /admin/audit (paginated, OWNER).

## D. Retention job

src/jobs/retention.ts: delete Enquiry and CareerInterest older than ENQUIRY_RETENTION_MONTHS (24), IdempotencyRecord > 24h, expired/revoked RefreshTokens > 30 days; daily unref'd timer (off in tests) + CLI `pnpm --filter backend job:retention`; audit-log counts.

## E. OpenAPI

Every route: zod request/response schemas, tags, summaries. Script `openapi:export` writes backend/openapi.json.

## F. Copy alignment and fallback generator (advisor decision)

Seed (backend/prisma/seed-data.ts) is the single source of copy. Set:

- futurePlans.steps: [{title:"E-commerce platform",body:"We aim to establish a comprehensive e-commerce platform."},{title:"Expanded product range",body:"We aim to expand our product range."},{title:"Employment opportunities",body:"We aim to create employment opportunities."},{title:"Nationwide reach",body:"We aim to serve customers across India."}]
- founder.bio: "Sumanth Kumar M founded SK AURUM, an emerging Indian consumer products brand. The aim is to bring a wide variety of quality products together under one trusted brand, with a focus on affordability, customer satisfaction and innovation."
- keep the seed's careers.intro and privacy.body.
  Add `pnpm --filter backend fallback:export` writing frontend/src/content/fallback.json in the contract shape {content:{blocks,settings,publishedAt:null}, categories: CategoryDetail[], openings: []} (stable key order, 2-space JSON, trailing newline, ids "cat-<slug>"); run it. Add backend/tests/contract/fallback.contract.test.ts (committed file deep-equals a fresh export) and schemas.contract.test.ts (frontend/src/lib/schemas.ts and backend request schemas accept/reject the same table of enquiry and career-interest payloads; any alias/include config goes in backend config only).

## G. Tests (Vitest + fastify.inject, real test Postgres)

Every endpoint: happy path, validation 400, 401, 403 (EDITOR on OWNER routes), CSRF rejection, pagination, idempotency replay + conflict. backend/tests/security/: SQLi-looking strings stored as plain text; XSS stripped; oversized JSON 413; MIME spoofing (jpg name with PNG/HTML/SVG/EXE bytes, SVG upload) 415; EXIF/GPS stripped after re-encode; lockout after 5; disallowed CORS origin gets no ACAO; JWT tamper/expiry via injected clock; refresh reuse revokes family; 6th enquiry 429; honeypot/too-fast store nothing. Resilience: failing MemoryMailer -> emailFailed true; failing MemoryStorage -> clean error, no row; DB failure -> /health/ready 503. Coverage: global lines >= 85%, 100% lines on src/modules/auth/** and validation/sanitize paths (per-glob thresholds).

## Acceptance (paste results)

- backend lint + typecheck 0 errors
- `DATABASE_URL_TEST=postgresql://postgres@localhost:5432/skaurum_test pnpm --filter backend test:coverage` passes with thresholds
- build; migrate deploy + seed on dev DB; run dist/server.js with backend/.env and curl: GET /content, /categories, /categories/electronics, POST /enquiries; ADMIN_EMAIL/ADMIN_PASSWORD admin:create; login with a cookie jar; GET /admin/me; upload a small PNG with the CSRF header; delete the test admin and media; stop the server by PID.
- fallback:export diff on fallback.json shows only the intended copy changes (explain).
- `pnpm format:check` passes for backend/ and the fallback file.
  Report: files (grouped), command results, coverage, security decisions, deviations, and the full admin endpoint list with methods (the admin UI is built from it).
