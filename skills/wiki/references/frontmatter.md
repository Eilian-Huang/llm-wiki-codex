# Frontmatter

This is the canonical metadata reference for first-version wiki pages. Keep
metadata small, readable, and compatible with the current `/wiki` workflows.

## Compiled wiki pages

Most reader-facing pages under `wiki/` should look like this:

```yaml
---
type: concept
title: "Creatine"
created: 2026-05-09
updated: 2026-05-09
tags:
  - nutrition
  - supplement
status: developing
confidence: medium
related:
  - "[[Protein Timing]]"
sources:
  - "[[Examine Creatine Guide]]"
provenance:
  raw:
    - ".raw/articles/2026-05-09-examine-creatine.md"
---
```

Notes:

- Required in practice: `type`, `title`, `created`, `updated`.
- Common page types: `source`, `concept`, `entity`, `comparison`, `question`,
  `report`, `domain`, and `meta`.
- Common status values: `seed`, `developing`, `mature`, `evergreen`, and
  `active` for operational/meta pages.
- Keep `provenance.raw` as vault-relative paths into `.raw/`.

## Raw source pages

Immutable source records under `.raw/` keep richer provenance:

```yaml
---
type: raw_source
title: "Source Title"
source_url: "https://example.com/article"
source_type: article
source_kind: url
source_identity: "https://example.com/article"
source_hash: "<sha256>"
content_type: text/html
cleanup_status: extracted
ingested_at: 2026-05-09T00:00:00+08:00
credibility: medium
research_session: "2026-05-09-creatine"
retrieved_by: "technical"
claims:
  - "Creatine improved short-duration power output."
---
```

Image source records use the same `raw_source` type under `.raw/images/` and add `source_kind: image`, `source_type: image`, `content_type`, and `vision_status`. `vision_status: supplied` is allowed only when OCR or vision text was actually supplied by the agentic layer; otherwise use `not_supplied`.

`.raw/.manifest.json` keeps one entry per source identity when possible. V2 entries should include `source_kind`, `source_type`, `source_identity`, `source_hash`, `raw_record`, `compiled_pages`, and ingestion timestamps while preserving the older `raw`, `compiled`, and `source_path`/`source_url` fields.

## YAML rules

- Use `YYYY-MM-DD` for compiled-page dates.
- Quote wikilinks in YAML: `"[[Page Name]]"`.
- Prefer list form over inline arrays for durable hand-written metadata.
- Keep nested metadata limited and intentional. `provenance.raw` is the main
  nested structure used by this repo.
- Update `updated` whenever page content meaningfully changes.

## Page-specific fields

Add only what the page needs. Common extras include:

- Source pages: `source_kind`, `source_type`, `author`, `date_published`, `url`, `key_claims`
- Entity pages: `entity_type`, `role`, `aliases`
- Comparison pages: `subjects`, `dimensions`, `verdict`
- Question pages: `question`, `answer_quality`
- Report pages: `confidence`, `open_questions`

Do not add compatibility metadata for non-canonical commands or alternate
runtime wrappers.
