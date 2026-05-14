# Use Explicit Operation Lifecycle Helper

We decided to represent useful hook-like behavior through `scripts/wiki-operation.js`, not through runtime hooks. `preflight` provides a structured read-only operation prelude, and `closeout` performs shared index/log/hot/lint maintenance when manual or multi-step writes need one parent-owned finish.

## Consequences

- `preflight` must not create files or mutate vault state.
- `closeout` may refresh indexes, append one log entry when given a message, refresh bounded hot cache, and run lint.
- `closeout` must not mutate `.raw/`, reserve DragonScale addresses, stage git changes, commit, install hooks, or automate Obsidian.
- Deterministic helpers that already own their postconditions should not blindly call closeout again and duplicate log entries.
- Parallel research or ingest workers must not run closeout; the parent operation owns shared closeout files.
