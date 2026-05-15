# Codex-native Obsidian Wiki Companion Spec

## Product

Build a Codex-native Obsidian wiki companion based on the LLM Wiki pattern. The product uses `claude-obsidian` as the implementation trunk and selectively adapts `llm-wiki` research capabilities without adopting llm-wiki's hub/topics structure.

For high-level sequencing and remaining roadmap direction, use `ROADMAP.md`. Detailed `.omx/plans/` files are historical or execution-level references.

The wiki is the durable artifact. Chat is the control surface.

## First-version Command Set

- `/wiki`: show status for the resolved named vault.
- `/wiki init --wiki <name>`: initialize a named vault with vault-local files.
- `/wiki research "<topic|question>" --wiki <name> [--deep] [--plan] [--sources N]`: run multi-agent write-through research.
- `/wiki query "<question>" --wiki <name>`: answer from the wiki and offer to save durable answers.
- `/wiki ingest <url|file> --wiki <name>`: ingest one source into `.raw/` and compile source-facing wiki pages.
- `/wiki lint --wiki <name>`: run structural provenance lint.
- `/wiki canvas --wiki <name>`: create or update file-based Obsidian canvas artifacts.

Out of scope for the first version: inventory, dataset, audit, output, assess, ingest-collection, and thesis commands.

## Vault Resolution

Named vaults are resolved from:

```text
~/.config/llm-wiki-codex/vaults.json
```

Registry schema:

```json
{
  "default": "nutrition",
  "vaults": {
    "nutrition": "D:/Wikis/nutrition",
    "work": "D:/Wikis/work"
  }
}
```

`--wiki nutrition` selects the `nutrition` named vault. It does not select a domain folder, namespace, or llm-wiki topic hub entry.

A Codex-only first-run helper may create or update this registry and initialize the target vault in one local flow. The helper is a Node utility script, not a multi-runtime installer and not an Obsidian plugin installer. It must preserve existing registry entries and require absolute vault paths.

## Vault Structure

Each named vault keeps a claude-obsidian style layout:

```text
<vault>/
  .raw/
    articles/
    images/
    papers/
    repos/
    notes/
    data/
    .manifest.json
  .obsidian/
  _attachments/
  _templates/
  wiki/
    index.md
    hot.md
    log.md
    overview.md
    sources/
    entities/
    concepts/
    comparisons/
    questions/
    domains/
    theses/
    reports/
    meta/
    canvases/
```

`/wiki init` creates only vault-local files. It must not install Obsidian community plugins, configure Local REST API, or modify global Obsidian settings.

The first-version init baseline may include vault-local Obsidian configuration files, core plugin preferences, CSS snippets, starter canvases, dashboards, templates, a getting-started page, and a vault-local agent protocol file. These are part of the vault artifact and do not imply global Obsidian automation.

The product root should not ship as a populated demo vault. Domain pages under `wiki/concepts/`, `wiki/entities/`, `wiki/comparisons/`, `wiki/questions/`, `wiki/sources/`, and `wiki/reports/` are created in the target vault through ingest, query save offers, and research.

First-version `/wiki init` did not create `.vault-meta/`. V2 enables DragonScale by default and creates `.vault-meta/` as vault-local state for address counters, rollout metadata, fold state, and semantic tiling thresholds. A compatibility escape hatch may preserve V1-style init for tests and migrations, but it is not the default user path.

## Source And Wiki Layers

`.raw/` is the immutable raw source layer. Raw files carry detailed provenance frontmatter:

```yaml
---
type: raw_source
title: "Example Source"
source_url: "https://example.com/article"
source_type: article
source_kind: url
source_identity: "https://example.com/article"
source_hash: "<sha256>"
content_type: text/html
cleanup_status: extracted
ingested_at: 2026-05-07T00:00:00+08:00
credibility: medium
research_session: "2026-05-07-protein-timing"
retrieved_by: "technical"
claims:
  - "Example claim extracted from the source."
---
```

`wiki/` is the compiled wiki layer. Compiled pages use concise frontmatter and keep raw provenance links:

```yaml
---
type: concept
title: "Creatine"
created: 2026-05-07
updated: 2026-05-07
tags: [nutrition, supplement]
status: developing
confidence: medium
related:
  - "[[Protein Timing]]"
sources:
  - "[[Examine Creatine Guide]]"
provenance:
  raw:
    - ".raw/articles/2026-05-07-examine-creatine.md"
---
```

Compiled-page cross-references use dual links:

```md
[[Creatine]] ([Creatine](../concepts/Creatine.md))
```

Saved query answers cite compiled wiki pages for readers and retain `.raw/` provenance links for auditability.

`/wiki ingest` accepts local text/Markdown files, HTTP(S) URLs, and local image files. URL records are stored under `.raw/articles/` after best-effort readable extraction. Image records are stored under `.raw/images/` as Markdown provenance records; deterministic helpers must not claim OCR or vision extraction unless the agentic layer supplies that text.

`.raw/.manifest.json` remains a `sources` array with optional `address_map`, and V2 entries include source identity, source kind, source hash, raw record path, compiled pages produced, and ingestion timestamps. Re-ingesting unchanged sources should report unchanged instead of duplicating compiled pages. Explicit force reprocessing must preserve stable DragonScale addresses.

## Hot Cache

Every wiki operation starts by resolving the named vault and reading `wiki/hot.md` when it exists. Meaningful writes refresh `wiki/hot.md`. The hot cache must stay bounded and must not become a log.

This behavior is implemented through Codex skill preludes and closeouts, not Claude Code runtime hooks.

V2.3 adds an explicit operation lifecycle helper:

```text
node scripts/wiki-operation.js --vault <vault> preflight
node scripts/wiki-operation.js --vault <vault> closeout --message "<summary>"
```

`preflight` is read-only and reports hot-cache summary, index freshness, initialized-vault checks, DragonScale status, and semantic tiling state. `closeout` refreshes indexes, appends a log entry only when a message is provided, refreshes bounded hot cache from recent log state, runs lint, and emits a JSON summary. It must not mutate `.raw/`, reserve DragonScale addresses, create git commits, install hooks, or automate Obsidian.

## Research

`/wiki research` is write-through by default. It writes raw sources, compiled pages, indexes, log entries, and hot cache updates into the target named vault.

Default research lanes:

- academic
- technical
- applied
- trends
- contrarian

`--deep` adds:

- historical
- adjacent
- data

`--plan` is opt-in and stops for plan confirmation before write-through execution. Ordinary research does not stop for confirmation. `--retardmax` is not part of the first-version command language.

Research outputs:

- raw sources in `.raw/<type>/`
- source summaries in `wiki/sources/`
- concepts in `wiki/concepts/`
- entities in `wiki/entities/`
- reports/playbooks in `wiki/reports/`
- optional research theses in `wiki/theses/` from `/wiki research` output mode
- durable follow-ups inside reports

Deterministic helper scripts may file postconditions from already-available source material. They do not replace the multi-agent research judgment in the skill; they make the resulting writes testable.

V2 adds a deterministic local-source research orchestration substrate. It can plan research lanes, ingest source files already available to Codex, write one compiled research report, and refresh indexes/log/hot/lint. It does not claim to perform live web research by itself; live source gathering remains part of the agentic `/wiki research` workflow.

The deterministic ingest helper can fetch a specific URL supplied by the user or parent agent. That is source ingestion, not autonomous live web research.

V2.1 adds lane packet validation and parent merge support for live multi-agent research. Lane agents do not mutate the vault; they return packets containing lane name, query angle, source candidates, accepted local paths or URLs, rejected sources with reasons, extracted claims, confidence, and status (`complete`, `partial`, `blocked`, or `skipped`). The parent operation validates packets, ingests accepted sources, files the report, refreshes indexes/log/hot, syncs DragonScale addresses, and runs lint.

V2.2 research reports should include claim tables, evidence for, evidence against, caveats, confidence, rejected-source notes, and durable follow-ups. Optional thesis pages may be written under `wiki/theses/` by `/wiki research` helpers, but this does not add a public `/wiki thesis` command.

If `/wiki research --wiki <name>` has no topic, DragonScale-enabled vaults should surface boundary candidates for user selection. No-topic boundary suggestions are not write-through execution; the user must pick a candidate or provide an explicit topic first.

## Query

`/wiki query` answers from the wiki and proactively asks whether durable, high-value answers should be filed into `wiki/questions/`. It supports internal query depths: `quick` for hot-cache/index lookup, `standard` for targeted compiled-page reading, and `deep` for cross-reference traversal plus research suggestions when evidence is thin. It does not silently write every answer. Do not introduce explicit save or no-save query flags in the first version.

## Canvas

Canvas support is file-based. Codex writes and maintains `.canvas` JSON files such as:

```text
wiki/canvases/main.canvas
wiki/canvases/research.canvas
```

No Obsidian REST API, MCP, or GUI automation is required.

First-version canvas helpers support starter canvases, status, text nodes, group zones, and idempotent file nodes for Markdown notes, images, PDFs, and other vault attachments.

Canvas file-node paths must be vault-relative and remain inside the target vault. Helpers should reject absolute paths and escaping paths instead of writing non-portable canvas references.

Canvas helpers must preserve unknown root, node, and edge fields when updating `.canvas` JSON. This keeps Obsidian-owned or future canvas metadata intact while Codex maintains its supported nodes.

Optional Obsidian REST, MCP, CLI, or GUI integrations may be referenced as user-managed workflow aids, but they must stay outside required install, init, and verification paths.

## Lint

First-version lint is structural provenance lint. It checks:

- required directories and files
- required frontmatter fields
- wikilinks and Markdown links
- `.raw/.manifest.json` consistency
- compiled-page provenance links
- stale `wiki/index.md`
- overlong `wiki/hot.md`
- orphan compiled pages
- duplicate wiki filename stems
- empty sections
- research report links to sources, concepts, and entities

It does not perform fresh web fact-checking or full truth-seeking audit.

DragonScale memory checks are V2 default behavior, not first-version lint. Semantic tiling should skip with an explicit status when no local provider or local model is configured, and lint must treat that as a dependency gate rather than a broken vault. When tiling data exists, review-threshold pairs are lint warnings and error-threshold pairs are lint errors.

## DragonScale V2

DragonScale is the default V2 memory layer. It adds:

- vault-local `.vault-meta/` state
- deterministic page addresses
- extractive log folds under `wiki/folds/`
- DragonScale-aware lint for address and metadata consistency
- boundary-first research topic suggestions
- semantic tiling checks when local embedding dependencies are available

DragonScale remains Codex-only and vault-local. It must not introduce multi-runtime packaging, global Obsidian setup, or live Obsidian automation.

When DragonScale is enabled, all newly written compiled pages must either preserve an existing valid address or reserve a new one through the single-writer helper path, then update `.raw/.manifest.json.address_map`.

Boundary scoring is read-only and ignores wikilinks inside fenced code blocks. Boundary result items expose outbound/inbound score reasons so no-topic research selection can explain candidates without writing anything.

Semantic tiling runs through `scripts/wiki-dragonscale.js tile`. The default baseline provider is local-only; missing providers return `skipped-no-provider`, and provider configs without a model return `skipped-no-model`. Supported baseline fixture config:

```json
{
  "type": "local-token-overlap",
  "model": "token-overlap-v1",
  "review_threshold": 0.35,
  "error_threshold": 0.75
}
```

Goal 15 adds a precomputed local embeddings JSON adapter:

```json
{
  "type": "local-embedding-json",
  "model": "local-embedding-export-v1",
  "embeddings": "embeddings.json",
  "review_threshold": 0.35,
  "error_threshold": 0.75
}
```

The embeddings file must stay inside the vault and is keyed by vault-relative compiled page path. Non-loopback endpoints are rejected; the deterministic helper must not call remote embedding APIs.

Tiling caches results under `.vault-meta/tiling-cache.json`. Optional reports must be vault-confined Markdown files under `wiki/meta/`.

## Implementation Constraints

- Ship only as a Codex plugin.
- Keep `AGENTS.md` as a portable protocol fallback.
- Do not implement multi-runtime packaging, generated prompt mirrors, `.claude-plugin/`, `.windsurf/`, or editor-specific compatibility bundles.
- Use Node.js utility scripts for deterministic file operations.
- First-version Node scripts use zero npm dependencies.
- Research orchestration remains in skill instructions; scripts handle deterministic validation and file maintenance.
- Tests are fixture-based structural tests, not mock agent tests and not live web research tests.
