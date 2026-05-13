---
name: wiki-lint
description: >
  Operation surface for /wiki lint. Resolves a named vault, reads hot cache and
  index first, runs structural provenance lint, and re-closes with index, log,
  hot-cache, lint, and V2 DragonScale checks when lint-driven fixes modify the vault.
---

# Wiki Lint

`/wiki lint` is the structural health check for the vault. It validates the
compiled wiki shape, provenance links, indexes, and hot-cache boundaries without
claiming external fact verification.

## References

Load these before acting:

- `../wiki/references/commands.md`
- `../wiki/references/lint.md`
- `../wiki/references/dragonscale.md`

## Prelude

1. Resolve `--wiki <name>` to the target vault path.
2. Read `wiki/hot.md` first.
3. Read `wiki/index.md` and any relevant sub-indexes before diagnosing drift.

## Workflow

1. Run `node scripts/wiki-lint.js --vault <absolute-path>`.
2. Use `node scripts/wiki-lint.js --vault <absolute-path> --json` when structured output is more useful than prose.
3. Group findings by structural issues, provenance issues, stale indexes, hot-cache bounds, orphan pages, and report-linkage gaps.
4. If the user wants fixes and they are safe, repair the affected vault pages directly.
5. After fixes, re-run lint to confirm the remaining issue set.
6. When `.vault-meta/` exists, use `../wiki/references/dragonscale.md` to interpret address, fold, and semantic-tiling findings.

## Deep Health Sweep

For broad "health check", "wiki audit", "find orphans", or large post-ingest reviews:

1. Use the deterministic lint script first to establish the structural baseline.
2. Then inspect selected pages or folders for higher-level issues the script cannot fully judge:
   - concepts or entities mentioned repeatedly but lacking their own page
   - unlinked mentions that should be wikilinks
   - stale `seed` pages that have not been updated in a long time
   - large pages that should be split or summarized
   - contradictory claims that need explicit callouts
3. Produce a report under `wiki/meta/lint-report-YYYY-MM-DD.md` only when the user asked for a durable report.
4. Do not auto-fix deep-sweep findings unless the user asks for fixes after seeing the report.
5. In V2, treat DragonScale address and metadata validation as default lint checks when `.vault-meta/` exists. Semantic tiling is default in intent but dependency-aware: report skipped status when local embedding prerequisites are unavailable.
6. Treat a semantic-tiling skip as a successful dependency gate, not as a vault failure.

Report shape:

```markdown
## Summary
- Pages scanned: N
- Issues found: N

## Critical

## Warnings

## Suggestions
```

## Closeout

If lint causes vault writes:

1. Run `node scripts/wiki-operation.js --vault <absolute-path> closeout --message "<summary>"` if fixes changed meaningful current context.
2. If you need finer control, refresh indexes, append one concise maintenance entry, refresh `wiki/hot.md`, and run lint directly.
3. Run `node scripts/wiki-lint.js --vault <absolute-path>` again when closeout reports remaining findings.

## Guardrails

- Do not claim lint performs external fact checking.
- Do not skip the hot-cache prelude just because lint is mostly structural.
- Do not make destructive cleanup changes without explicit direction.
- Do not downgrade a dependency-aware semantic tiling skip into a hard failure.
