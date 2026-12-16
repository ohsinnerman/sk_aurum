# AGENTS.md: guide for coding agents (Codex, Claude Code, others)

SK AURUM: a brand showcase website for an Indian consumer-products brand. It has no cart, checkout, payments or customer accounts. Public site plus an owner-only admin panel.

## Layout

- `frontend/`: Next.js 16 (App Router), React 19, Tailwind v4, GSAP/motion/Lenis. Fonts: Playfair Display (headlines) + Manrope (body).
- `backend/`: Fastify 5 API, Prisma 7 + SQLite (Cloudflare D1 in production; a local file in development and tests), Zod 4, PBKDF2-SHA256 (WebCrypto) + JWT cookies, sharp image pipeline (Node) or the pure-JS one on Workers. `backend/cloudflare/lite` is an eval-free Fastify subset the API Worker is bundled with; run `pnpm --filter backend test:lite` after changing anything the API relies on from Fastify or its plugins.
- pnpm 10 workspace, Node 22.

## Commands (run from the repo root)

```bash
pnpm install
pnpm --filter backend db:migrate && pnpm --filter backend db:seed   # local SQLite database, once
pnpm dev                                   # site :3000, API :4000
pnpm --filter frontend lint && pnpm --filter frontend typecheck && pnpm --filter frontend test
pnpm --filter backend lint && pnpm --filter backend typecheck && pnpm --filter backend test && pnpm --filter backend test:lite
pnpm --filter frontend exec playwright test --project=chromium --trace off                    # browser tests
```

Run the relevant lint, typecheck and tests before every commit.

## Rules that must not be broken

1. **Never invent business facts** (addresses, GST numbers, prices, claims, testimonials). The approved copy lives in `backend/prisma/seed-data.ts`. After changing it, run `pnpm --filter backend fallback:export`, which regenerates `frontend/src/content/fallback.json`; contract tests fail on drift.
2. **Never commit secrets.** Only the `.env.example` files are committed.
3. **Design:** all-white site (white and ivory backgrounds). Black only for text and thin lines; gold is the accent. See `DESIGN.md`. `frontend/src/styles/contrast.test.ts` enforces WCAG AA contrast.
4. Respect `prefers-reduced-motion`, and keep accessibility at WCAG 2.2 AA.
5. No "Private Limited" suffix in the company name, and no hard-coded domain (use `NEXT_PUBLIC_SITE_URL`).
6. The privacy policy is a draft for lawyer review. Keep its draft notice.
7. Do not deploy. The owner deploys.

## Where to read more

- `README.md`: setup and every environment variable.
- `docs/PROJECT_STATUS.md`: what is done and what is open.
- `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/SECURITY.md`, `docs/TESTING.md`, `docs/DEPLOYMENT.md`.
- Client logo files: `frontend/public/brand/sk-aurum-*.png`.

## Hosting

Cloudflare only (decided, Free plan): website on Workers via OpenNext (`frontend/wrangler.jsonc`); API as a plain Worker (`backend/wrangler.jsonc`, `backend/cloudflare/api-worker.ts`) bundled with fastify-lite (`backend/cloudflare/lite`, aliased in place of `fastify` and `@fastify/*`); database in **D1** (binding `DB`, migrations in `backend/migrations`); photos in R2 (`STORAGE_PROVIDER=r2`). The owner accepted PBKDF2 (25k rounds) instead of Argon2id and browser-side image resizing to fit the 10 ms CPU limit (see `docs/SECURITY.md`, "Accepted risks"). **D1 has no transactions:** never rely on `prisma.$transaction` for correctness (see `backend/README.md`, "Database changes"). Steps: `docs/DEPLOYMENT.md`.
