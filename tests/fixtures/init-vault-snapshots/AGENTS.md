# LLM Wiki Codex Vault Protocol

This vault is a durable, Obsidian-compatible wiki maintained through Codex and deterministic helper scripts.

## Operating Rules

- The wiki is the durable artifact; chat is the control surface.
- Read `wiki/hot.md` at the start of every wiki operation when it exists.
- Read `wiki/index.md` or relevant sub-indexes before opening many individual pages.
- Treat `.raw/` as immutable after ingestion.
- Treat `wiki/` as compiled, agent-maintained synthesis.
- Use dual links for compiled cross-references when practical: `[[Name]] ([Name](../concepts/Name.md))`.
- After meaningful writes, refresh indexes, append `wiki/log.md`, refresh `wiki/hot.md`, and run lint.

## Commands

```text
/wiki
/wiki ingest <url|file>
/wiki query "<question>"
/wiki research "<topic|question>"
/wiki lint
/wiki canvas
```

## Vault Layout

- `.raw/` stores source provenance and ingestion manifests.
- `wiki/sources/` stores compiled source pages.
- `wiki/concepts/`, `wiki/entities/`, and `wiki/comparisons/` store synthesized knowledge pages.
- `wiki/reports/` stores durable research outputs.
- `wiki/meta/` stores dashboards and maintenance artifacts.
- `wiki/canvases/` stores file-based Obsidian canvases.
