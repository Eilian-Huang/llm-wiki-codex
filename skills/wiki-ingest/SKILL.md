---
name: wiki-ingest
description: >
  Operation surface for /wiki ingest. Resolves a named vault, reads hot cache and
  index first, preserves immutable raw provenance, compiles linked wiki pages, and
  closes with index, log, hot-cache, lint, and V2 DragonScale updates when present.
---

# Wiki Ingest

`/wiki ingest` turns one URL, file, image, or browser capture bundle into
durable vault knowledge. Ingest the source once, preserve raw provenance, then
update the compiled wiki around it.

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

1. Classify the input as a local text/Markdown file, HTTP(S) URL, local image file, or local browser capture JSON.
2. For URL input, use the deterministic helper's Node built-in fetch and conservative readable extraction. Do not claim exact `defuddle` parity and do not add npm dependencies.
3. For image input, perform any OCR/vision work in the agentic layer first if available, then pass the result as extracted text. If no OCR/vision step happened, record `vision_status: not_supplied`; do not fake image understanding.
4. Preserve one immutable raw source record under the appropriate `.raw/` area with provenance metadata:
   - URLs: `.raw/articles/`
   - images: `.raw/images/`
   - local text/Markdown files: `.raw/notes/`
5. If `scripts/wiki-ingest.js` exists, prefer `node scripts/wiki-ingest.js --vault <absolute-path> --source <file-or-url> [--title "<title>"] [--force] [--extracted-text "<text>"]` or `node scripts/wiki-ingest.js --vault <absolute-path> --capture <capture.json>` for deterministic staging. Otherwise, perform the same vault-local writes directly.
6. Create or update the compiled source page in `wiki/sources/` using the page metadata conventions from `../wiki/references/frontmatter.md`.
7. Create or update linked concept, entity, comparison, domain, or report pages only when the source adds durable knowledge.
8. Use dual links for compiled cross-references when practical.
9. Record contradictions instead of silently overwriting earlier claims.
10. When `.vault-meta/` exists, keep DragonScale state vault-local and single-writer. Address reservation belongs to the parent operation, not parallel subagents.

The deterministic helper records source identity, kind, SHA-256 hash, raw record path, produced compiled pages, and address-map updates in `.raw/.manifest.json`. Re-running an unchanged source should report unchanged; `--force` reprocesses while preserving the existing DragonScale address.

## Browser Capture Bundles

A Codex browser session may produce a local capture JSON bundle when an ordinary
URL fetch cannot see the rendered page. The bundle should include the source
URL, final URL, retrieval timestamp, rendered title, canonical URL when known,
visible or selected article text, optional screenshot path, capture method, and
warnings such as `login_wall` or `partial_extraction`.

Use `node scripts/wiki-ingest.js --vault <absolute-path> --capture <capture.json>`
to ingest that already-captured evidence. This does not make browser automation a runtime dependency:
the deterministic helper only reads the local JSON bundle, copies any local
screenshot into `_attachments/browser-captures/`, records missing browser text as
warnings, and preserves raw capture provenance under `.raw/articles/`.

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

1. If the deterministic ingest helper already performed index/log/hot updates, inspect its output and continue to lint verification.
2. For manual or batch-parent writes, run `node scripts/wiki-operation.js --vault <absolute-path> closeout --message "<summary>"`.
3. If you need finer control, refresh indexes, append one concise operation log entry, refresh `wiki/hot.md`, and run lint directly.
4. Do not let child agents or batch workers run closeout; the parent operation owns shared files.

## Guardrails

- Do not mutate existing raw source files after ingestion.
- Do not skip the hot-cache prelude, even for a single-file ingest.
- Do not create duplicate compiled pages when an existing wiki page should be updated.
- Do not treat ingest as chat-only summarization; the goal is durable vault state.
- Do not let parallel workers reserve DragonScale addresses or mutate shared `.vault-meta/` files.
