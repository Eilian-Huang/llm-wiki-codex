# Keep Hot Cache as the Wiki Operation Prelude

We decided to keep `wiki/hot.md` as a bounded hot cache and make it part of every wiki operation prelude. After resolving the named vault, Codex should read the hot cache, then read the index or relevant sub-indexes before executing query, research, ingest, lint, or init workflows.

## Consequences

- `wiki/hot.md` remains a compact recent-context cache, not a log.
- Research, ingest, saved query answers, init changes, and other meaningful writes must refresh the hot cache.
- The cache should remain small enough to be useful for Codex context budgeting.
- The first version does not need Claude Code hooks for hot-cache loading. Codex skills own the prelude and closeout behavior directly.
