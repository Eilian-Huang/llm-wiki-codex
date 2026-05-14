# LLM Wiki Codex Agent Protocol

This repository defines a Codex-native, Codex-only Obsidian wiki companion. The product keeps the claude-obsidian vault shape and adapts llm-wiki research/provenance behavior into Codex skills and zero-dependency Node scripts.

Use `ROADMAP.md` as the high-level roadmap. Treat `.omx/plans/` as detailed execution history and planning evidence.

## Operating Rules

- The wiki is the durable artifact; chat is the control surface.
- Resolve named vaults from `~/.config/llm-wiki-codex/vaults.json`.
- `--wiki <name>` selects a named Obsidian vault, not a topic folder.
- Read `wiki/hot.md` at the start of every wiki operation when it exists.
- Read `wiki/index.md` or relevant sub-indexes before opening many individual pages.
- Treat `.raw/` as immutable after ingestion.
- Treat `wiki/` as compiled, agent-maintained synthesis.
- Use dual links for compiled cross-references when practical: `[[Name]] ([Name](../concepts/Name.md))`.
- Canvas file nodes must use vault-relative paths, stay inside the named vault, and preserve unknown `.canvas` JSON fields.
- DragonScale is default-on in V2, but remains vault-local. Address reservation is single-writer, and semantic tiling should report an explicit skipped status when local embedding dependencies are unavailable.
- Do not add multi-runtime packaging, generated prompt mirrors, `.claude-plugin/`, `.windsurf/`, `CLAUDE.md`, or `GEMINI.md`.
- After meaningful writes, refresh indexes, append `wiki/log.md`, refresh `wiki/hot.md`, and run lint.

## Commands

First-version product commands:

```text
/wiki
/wiki init --wiki <name>
/wiki research "<topic|question>" --wiki <name> [--deep] [--plan] [--sources N]
/wiki query "<question>" --wiki <name>
/wiki ingest <url|file> --wiki <name>
/wiki lint --wiki <name>
/wiki canvas --wiki <name>
```

Deferred commands: inventory, dataset, audit, output, assess, ingest-collection, and thesis.

## Deterministic Scripts

Use Node.js standard-library scripts for deterministic operations:

```powershell
node scripts/wiki-registry.js resolve --wiki nutrition
node scripts/wiki-init.js --vault <absolute-path> --title "Nutrition Wiki"
node scripts/wiki-dragonscale.js --vault <absolute-path> status
node scripts/wiki-dragonscale.js --vault <absolute-path> init
node scripts/wiki-dragonscale.js --vault <absolute-path> address --peek
node scripts/wiki-dragonscale.js --vault <absolute-path> boundary --json --top 5
node scripts/wiki-dragonscale.js --vault <absolute-path> tile --peek --json
node scripts/wiki-dragonscale.js --vault <absolute-path> tile --provider <provider.json> --report wiki/meta/tiling-report.md --json
node scripts/wiki-operation.js --vault <absolute-path> preflight
node scripts/wiki-operation.js --vault <absolute-path> closeout --message "Operation summary"
node scripts/wiki-ingest.js --vault <absolute-path> --source <file-or-url> --title "Source Title"
node scripts/wiki-query.js --vault <absolute-path> plan --question "Question" --mode quick|standard|deep --json
node scripts/wiki-query.js --vault <absolute-path> save --title "Answer Title" --question "Question" --answer "Answer" --source "wiki/sources/source-title.md"
node scripts/wiki-research.js validate-lane-packet --packet <file> --json
node scripts/wiki-research.js --vault <absolute-path> merge-lanes --topic "Topic" --packet <file> [--thesis] --json
node scripts/wiki-research.js --vault <absolute-path> file-report --topic "Topic" --summary "Summary" --source "wiki/sources/source-title.md" [--thesis]
node scripts/wiki-index.js --vault <absolute-path>
node scripts/wiki-lint.js --vault <absolute-path>
node scripts/wiki-canvas.js --vault <absolute-path> create --name research
node scripts/wiki-canvas.js --vault <absolute-path> add-file --canvas research --file "_attachments/chart.png"
```

Run tests before claiming completion:

```powershell
node --test tests
```

## Research

`/wiki research` writes through by default. It should gather sources, preserve raw provenance, compile source/concept/entity/report pages, update hot cache and indexes, then run lint.

Default lanes: academic, technical, applied, trends, contrarian.

Deep lanes add: historical, adjacent, data.

If `--plan` is present, produce a research plan and stop for confirmation before write-through execution.

Use `skills/wiki-research` for the agentic workflow. Lane agents return packets only; the parent validates packets, ingests accepted sources, and merges reports with `scripts/wiki-research.js merge-lanes`.

## Query

`/wiki query` answers from the target wiki first. Cite compiled wiki pages for readers and keep raw provenance available for auditability. When an answer is durable or high-value, ask whether to file it under `wiki/questions/`.

If the wiki lacks evidence, state the gap and suggest ingestion or research.

Use `skills/wiki-query` for the answer workflow and `scripts/wiki-query.js save` only after the user accepts the save offer.

## Ingest

`/wiki ingest` reads the source, preserves an immutable raw record, creates or updates source-facing compiled pages, and refreshes index/log/hot/lint. Use `scripts/wiki-ingest.js` for deterministic local text/Markdown, HTTP(S) URL, and image source records. Image vision/OCR text must come from the agentic layer; deterministic helpers must not fake it.

## Lint Boundary

First-version lint checks structure, frontmatter, links, manifest consistency, provenance links, stale indexes, hot cache bounds, orphan pages, duplicate wiki filename stems, empty sections, and research report linkage. It does not perform external fact checking.
