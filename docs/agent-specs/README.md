# Agent specs (relaunch prompts)

Each file is the full prompt given to a code-writer agent. To relaunch one after an interruption, start a `code-writer` agent (Sonnet, medium effort) with:

> Read docs/agent-specs/<FILE>.md and execute it. RESUME MODE: earlier work exists. First `git fetch origin wip/f2-b2-snapshot` and compare it with the working tree and `main`; reuse what is already done and correct, finish the rest, and re-run every acceptance check.

| File | Package | Status when saved |
|---|---|---|
| B2-backend-features.md | Backend Phase 6 | running, unfinished |
| F2-public-pages.md | Frontend Phase 4 (white theme) | running, unfinished |
