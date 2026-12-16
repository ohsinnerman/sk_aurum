# AGENTS.md: guide for coding agents (Codex, Claude Code, others)

SK AURUM: a brand showcase website for an Indian consumer-products brand. It has no cart, checkout, payments or customer accounts. Public site plus an owner-only admin panel.

## Layout

- `frontend/`: Next.js 16 (App Router), React 19, Tailwind v4, GSAP/motion/Lenis. Fonts: Playfair Display (headlines) + Manrope (body).
- `backend/`: Fastify 5 API, Prisma 7 + PostgreSQL, Zod 4, Argon2id + JWT cookies, sharp image pipeline.
- pnpm 10 workspace, Node 22.

## Commands (run from the repo root)

```bash
pnpm install
pnpm dev                                   # site :3000, API :4000 (needs Postgres; see README Quick start)
pnpm --filter frontend lint && pnpm --filter frontend typecheck && pnpm --filter frontend test
pnpm --filter backend lint && pnpm --filter backend typecheck && pnpm --filter backend test   # needs DATABASE_URL_TEST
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

## Open decision (ask the owner before starting)

Moving hosting to Cloudflare. Options:

- **(a) Cloudflare Containers for the API**, which runs the existing Docker image. The website goes on Workers via `@opennextjs/cloudflare`; the database stays on Neon Postgres; photos move to R2.
- **(b) Full rewrite** for Workers + D1.
- **(c) Website only** on Cloudflare; the API stays on Render.
