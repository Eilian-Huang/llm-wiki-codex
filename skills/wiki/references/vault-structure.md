# Vault Structure

Named vaults keep the claude-obsidian shape with a stronger provenance layer:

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

`.raw/` is immutable source material. `wiki/` is compiled, reader-facing synthesis.

First-version init does not create `.vault-meta/`. In V2, DragonScale is default-on and `.vault-meta/` becomes vault-local state for deterministic addresses, fold metadata, rollout metadata, and semantic tiling thresholds.

Compiled pages keep concise frontmatter:

```yaml
---
type: concept
title: "Creatine"
created: 2026-05-07
updated: 2026-05-07
tags: [nutrition]
status: developing
confidence: medium
provenance:
  raw:
    - ".raw/articles/source.md"
---
```

Raw source files keep detailed provenance:

```yaml
---
type: raw_source
title: "Source Title"
source_url: "https://example.com"
source_type: article
source_kind: url
source_identity: "https://example.com"
source_hash: "<sha256>"
cleanup_status: extracted
ingested_at: 2026-05-07T00:00:00+08:00
credibility: medium
research_session: "2026-05-07-topic"
retrieved_by: "academic"
claims:
  - "Claim extracted from the source."
---
```

Cross-references use dual links where practical:

```md
[[Creatine]] ([Creatine](../concepts/Creatine.md))
```
