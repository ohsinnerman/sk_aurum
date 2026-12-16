# Agent specs (relaunch prompts)

Each file is the full prompt given to a code-writer agent. To relaunch one after an interruption, start a `code-writer` agent (Sonnet, medium effort) with:

> Read docs/agent-specs/<FILE>.md and execute it. RESUME MODE: earlier work exists. First `git fetch origin wip/f2-b2-snapshot` and compare it with the working tree and `main`; reuse what is already done and correct, finish the rest, and re-run every acceptance check.

| File                        | Package                                                        | Status when saved                                                                     |
| --------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| B2-backend-features.md      | Backend Phase 6                                                | done (0055b9b)                                                                        |
| F2-public-pages.md          | Frontend Phase 4 (white theme)                                 | resumed 2026-12-16, in progress                                                       |
| F3-admin-ui.md              | Frontend Phase 7 admin + revalidate route                      | started 2026-12-16                                                                    |
| F4-integration-hardening.md | Phase 8 integration, a11y, SEO, CSP, Lighthouse, full CI       | started 2026-12-16                                                                    |
| D1-docs.md                  | Phase 9 docs, render.yaml, smoke script                        | started 2026-12-16                                                                    |
| B3-vercel-backend.md        | Backend on Vercel (cron, Blob, uploads, serverless mail, Neon) | PAUSED by client 2026-12-16; partial work on branch `wip/vercel-backend`, not on main |
