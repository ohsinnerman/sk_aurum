# Contributing to SK AURUM

Thanks for helping. This is a small client project with a deliberately simple workflow. Read [README.md](README.md) to get it running, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) to understand it, and [docs/TESTING.md](docs/TESTING.md) for the checks.

## Ground rules

- **Never invent business facts**: no statistics, awards, certifications, addresses, prices or testimonials. Copy comes from the client brief or is an honest placeholder (an empty state, a clearly marked draft).
- **The site is white** (client Amendment 1): black only for text and hairlines, gold as the accent, and gold text only in deep gold. Colours, fonts and easings come from the tokens in [DESIGN.md](DESIGN.md), never from raw values.
- **Every animation has a reduced-motion path** that leaves the content complete and readable.
- **No secrets in git.** Only `.env.example` files are committed. Do not paste secrets into issues, pull requests or logs.
- **No hard-coded domain.** The site origin is `NEXT_PUBLIC_SITE_URL`.
- Phase 2 e-commerce is out of scope; do not add carts, checkout or customer login. See [docs/ROADMAP.md](docs/ROADMAP.md).

## Branching

| Branch              | Purpose                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `main`              | Always deployable; the owner deploys it to Cloudflare. CI must pass before anything is merged |
| `feat/<short-name>` | A feature or a phase of work, for example `feat/backend-api`                                  |
| `fix/<short-name>`  | A bug fix                                                                                     |
| `docs/<short-name>` | Documentation only                                                                            |

Keep branches short-lived. Rebase or merge `main` into your branch before opening a pull request.

## Commits: Conventional Commits

Format: `type(scope): short summary in the imperative`, for example `fix(backend): reject uploads with a spoofed content type`.

| Type       | Use for                                           |
| ---------- | ------------------------------------------------- |
| `feat`     | A new user-visible capability                     |
| `fix`      | A bug fix                                         |
| `docs`     | Documentation only                                |
| `test`     | Adding or fixing tests                            |
| `chore`    | Tooling, dependencies, configuration              |
| `refactor` | Code change that neither fixes nor adds behaviour |
| `perf`     | A performance improvement                         |

Small, meaningful commits. Never commit `.env` files, `node_modules`, build output or uploaded media. A pre-commit hook (Husky and lint-staged) formats staged files with Prettier.

## Before you open a pull request

Run, from the repository root:

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test
```

Add `pnpm --filter frontend test:e2e` when you change pages, navigation, forms or styling, and re-run `node scripts/openapi-to-md.mjs` after `pnpm --filter backend openapi:export` when you change an API route. If you change seed copy, run `pnpm --filter backend fallback:export` so `frontend/src/content/fallback.json` matches (a contract test fails otherwise).

## Pull request checklist

This mirrors [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md), which is filled in automatically when you open a pull request.

- [ ] Lint, typecheck and tests pass
- [ ] No secrets committed
- [ ] No invented business facts (copy comes from the brief or is an honest placeholder)
- [ ] Reduced-motion path checked
- [ ] Accessibility checked
- [ ] Docs updated

Describe what changed and why, and attach before and after screenshots for visual changes. Use the issue templates in `.github/ISSUE_TEMPLATE` for bugs and feature requests.

## Code standards

- TypeScript strict. No `any` without a comment saying why.
- API: routes call services, services call repositories; no Prisma calls in routes. Validate every input with Zod and declare a response schema for every status. See `backend/src/modules/README.md`.
- Write tests with the code. Backend line coverage must stay at or above 85%, and 100% on auth and validation paths (enforced by the test run).
- Accessibility is part of "done": semantic HTML, visible focus, keyboard operation, text alternatives. axe runs in the e2e suite.
- Document why, not only what, and keep docs in step with the code in the same pull request.

## Agent roles

Much of this repository was built by AI agents working to written specs. If you use agents on it, keep the same separation of duties. The environment notes every agent must read first are in [docs/AGENT_HANDOFF.md](docs/AGENT_HANDOFF.md) (toolchain pins, the local database, network limits, file ownership), and the running status is in [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md).

| Role        | Does                                                                                | Does not                                          |
| ----------- | ----------------------------------------------------------------------------------- | ------------------------------------------------- |
| advisor     | Plans phases, writes specs, reviews, runs the checks, commits                       | Hand work off without acceptance commands         |
| code-writer | Builds a feature from a scoped spec, with tests, inside the files the spec assigns  | Invent facts, commit, edit files outside its spec |
| bug-fixer   | Fixes one contained failure given with its output; escalates after two failed tries | Refactor or widen the change                      |

Agent definitions live in `.claude/agents/`, and the scoped specs in `docs/agent-specs/`.

## Reporting a security problem

Do not open a public issue. Email the project contact given in [docs/SECURITY.md](docs/SECURITY.md).
