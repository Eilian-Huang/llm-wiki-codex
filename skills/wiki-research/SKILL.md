---
name: wiki-research
description: >
  Operation surface for /wiki research. Resolves a named vault, reads hot cache and
  index first, runs write-through research by default, preserves raw provenance,
  and closes with index, log, hot-cache, and lint updates.
---

# Wiki Research

`/wiki research` produces durable vault changes by default. The research result is
not complete until sources, compiled pages, and follow-up state are written back to
the wiki.

## References

Load these before acting:

- `../wiki/references/commands.md`
- `../wiki/references/research.md`
- `../wiki/references/vault-structure.md`

## Prelude

1. Resolve `--wiki <name>` to the target vault path.
2. Read `wiki/hot.md` first.
3. Read `wiki/index.md` and relevant sub-indexes before opening many compiled pages.
4. Start from the existing vault context before broadening to web or source gathering.

## Workflow

1. If the user passed `--plan`, produce a short research plan and stop for confirmation before any write-through work.
2. Without `--plan`, treat research as write-through by default.
3. Use the default lanes `academic`, `technical`, `applied`, `trends`, and `contrarian`.
4. Add `historical`, `adjacent`, and `data` when the user passed `--deep`.
5. Gather sources, preserve immutable raw notes under `.raw/`, and keep provenance paths auditable.
6. Create or update the relevant compiled pages under `wiki/sources/`, `wiki/concepts/`, `wiki/entities/`, and `wiki/reports/`.
7. Preserve contradictions, confidence, open questions, and durable follow-ups in the report.
8. When `scripts/wiki-research.js` exists, prefer it for deterministic report filing and final postconditions. Otherwise, perform the equivalent vault-local writes directly.

## Closeout

After any write-through research pass:

1. Refresh indexes with `node scripts/wiki-index.js --vault <absolute-path>`.
2. Append a concise research entry to `wiki/log.md`.
3. Refresh `wiki/hot.md` with the topic, new pages, confidence notes, and open questions.
4. Run `node scripts/wiki-lint.js --vault <absolute-path>`.

## Guardrails

- Do not treat research as chat-only unless the user explicitly invoked `--plan`.
- Do not introduce a separate autonomous-research command surface.
- Do not skip raw provenance preservation.
- Do not drop source counts or compiled-page links from the final filed report.
