# Codex-native Obsidian Wiki Companion Spec

## Product

Build a Codex-native Obsidian wiki companion based on the LLM Wiki pattern. The product uses `claude-obsidian` as the implementation trunk and selectively adapts `llm-wiki` research capabilities without adopting llm-wiki's hub/topics structure.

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

## Vault Structure

Each named vault keeps a claude-obsidian style layout:

```text
<vault>/
  .raw/
    articles/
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

First-version `/wiki init` does not create `.vault-meta/`. That directory is reserved for the optional DragonScale extension, where address counters, rollout metadata, and semantic tiling thresholds become meaningful.

## Source And Wiki Layers

`.raw/` is the immutable raw source layer. Raw files carry detailed provenance frontmatter:

```yaml
---
type: raw_source
title: "Example Source"
source_url: "https://example.com/article"
source_type: article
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

## Hot Cache

Every wiki operation starts by resolving the named vault and reading `wiki/hot.md` when it exists. Meaningful writes refresh `wiki/hot.md`. The hot cache must stay bounded and must not become a log.

This behavior is implemented through Codex skill preludes and closeouts, not Claude Code runtime hooks.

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
- durable follow-ups inside reports

Deterministic helper scripts may file postconditions from already-available source material. They do not replace the multi-agent research judgment in the skill; they make the resulting writes testable.

## Query

`/wiki query` answers from the wiki and proactively asks whether durable, high-value answers should be filed into `wiki/questions/`. It does not silently write every answer. Do not introduce explicit save or no-save query flags in the first version.

## Canvas

Canvas support is file-based. Codex writes and maintains `.canvas` JSON files such as:

```text
wiki/canvases/main.canvas
wiki/canvases/research.canvas
```

No Obsidian REST API, MCP, or GUI automation is required.

First-version canvas helpers support starter canvases, status, text nodes, group zones, and idempotent file nodes.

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

DragonScale memory checks are a desired second-version optional extension, not part of first-version lint.

## Implementation Constraints

- Ship primarily as a Codex plugin.
- Keep `AGENTS.md` as a portable protocol fallback.
- Use Node.js utility scripts for deterministic file operations.
- First-version Node scripts use zero npm dependencies.
- Research orchestration remains in skill instructions; scripts handle deterministic validation and file maintenance.
- Tests are fixture-based structural tests, not mock agent tests and not live web research tests.
