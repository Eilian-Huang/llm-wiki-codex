---
name: wiki-ingest
description: >
  Operation surface for /wiki ingest. Resolves a named vault, reads hot cache and
  index first, preserves immutable raw provenance, compiles linked wiki pages, and
  closes with index, log, hot-cache, lint, and V2 DragonScale updates when present.
---

# Wiki Ingest

`/wiki ingest` turns one URL or file into durable vault knowledge. Ingest the
source once, preserve raw provenance, then update the compiled wiki around it.

## References

Load these before acting:

- `../wiki/references/commands.md`
- `../wiki/references/frontmatter.md`
- `../wiki/references/dragonscale.md`
- `../wiki/references/vault-structure.md`

## Prelude

1. Resolve `--wiki <name>` to the target vault path.
2. Read `wiki/hot.md` if it exists.
3. Read `wiki/index.md` and any relevant sub-index before opening individual pages.
4. Check whether the source already exists in `.raw/` or has an existing compiled page.

## Workflow

1. Classify the input as a local file or URL.
2. For URL input, optionally clean noisy article pages before ingest:
   - If `defuddle` is already installed and the page is mostly article content, you may run it first to produce a cleaner local markdown file.
   - Keep the original URL in raw provenance even when ingesting cleaned output.
   - Do not install `defuddle` automatically, do not add npm dependencies, and do not block ingest when it is unavailable.
3. Preserve one immutable raw copy under the appropriate `.raw/` area with provenance metadata.
4. If `scripts/wiki-ingest.js` exists, prefer `node scripts/wiki-ingest.js --vault <absolute-path> --source <file> [--title "<title>"]` for deterministic staging. Otherwise, perform the same vault-local writes directly.
5. Create or update the compiled source page in `wiki/sources/` using the page metadata conventions from `../wiki/references/frontmatter.md`.
6. Create or update linked concept, entity, comparison, domain, or report pages only when the source adds durable knowledge.
7. Use dual links for compiled cross-references when practical.
8. Record contradictions instead of silently overwriting earlier claims.
9. When `.vault-meta/` exists, keep DragonScale state vault-local and single-writer. Address reservation belongs to the parent operation, not parallel subagents.

## Batch Ingest

When the user provides multiple sources or asks to ingest everything pending:

1. Dispatch Codex native subagents only when sources can be processed independently.
2. Give each subagent one source file, the vault path, and the relevant user emphasis.
3. Each subagent may create or update source, concept, entity, comparison, or report pages, but it must not mutate `.raw/`.
4. Each subagent must not update `wiki/index.md`, `wiki/log.md`, or `wiki/hot.md`; the parent operation owns those shared closeout files.
5. The parent operation merges subagent summaries, resolves duplicate-page proposals, refreshes indexes, appends one operation log entry, refreshes hot cache, and runs lint.
6. In V2, DragonScale address assignment is default-on when the vault has `.vault-meta/`; keep address assignment single-writer in the parent operation.
7. If the batch spans boundary-heavy research topics, use `../wiki/references/dragonscale.md` to guide follow-up suggestions, but do not turn it into automatic content generation.

Subagent report format:

```markdown
Source: [title]
Created: [[Page 1]], [[Page 2]]
Updated: [[Page 3]], [[Page 4]]
Contradictions: [[Page 5]] conflicts with [[Page 6]] on [topic]
Key insight: [one sentence]
```

## Closeout

After any write:

1. Refresh indexes with `node scripts/wiki-index.js --vault <absolute-path>`.
2. Append a concise operation entry to `wiki/log.md`.
3. Refresh `wiki/hot.md` with the new source, touched pages, and open threads.
4. Run `node scripts/wiki-lint.js --vault <absolute-path>`.

## Guardrails

- Do not mutate existing raw source files after ingestion.
- Do not skip the hot-cache prelude, even for a single-file ingest.
- Do not create duplicate compiled pages when an existing wiki page should be updated.
- Do not treat ingest as chat-only summarization; the goal is durable vault state.
- Do not let parallel workers reserve DragonScale addresses or mutate shared `.vault-meta/` files.
