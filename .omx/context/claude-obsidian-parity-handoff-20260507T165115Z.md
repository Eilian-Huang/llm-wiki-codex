# Compressed Handoff: Claude Obsidian Parity

## Objective

Implement minimal `claude-obsidian` trunk parity for `D:\Code\llm-wiki-codex`.

## Non-negotiable Product Decisions

- `claude-obsidian` is the structural/behavioral trunk.
- Keep Codex-native plugin primary and portable `AGENTS.md` fallback.
- Command entry remains `/wiki`; setup command is `/wiki init`, not scaffold.
- `--wiki nutrition` resolves a named vault from `~/.config/llm-wiki-codex/vaults.json`.
- `/wiki research` is write-through by default; `--plan` previews.
- `/wiki query` answers first and asks whether to save durable answers; do not add `--save` or `--no-save`.
- No npm dependencies.
- No Obsidian REST/MCP/GUI/community-plugin installation in first version.

## Current State

- Existing scripts: registry, init, index, lint, canvas.
- Existing tests pass with `node tests\index.js`.
- Missing trunk layer: operation-specific workflow skills, richer vault init, deterministic ingest/query/research postcondition helpers, deeper canvas/lint.

## Implementation Slices

1. Skills: create `skills/wiki-ingest`, `skills/wiki-query`, `skills/wiki-research`, `skills/wiki-lint`, `skills/wiki-canvas`; update `skills/wiki/SKILL.md`.
2. Init: enrich `scripts/wiki-init.js` and `tests/test-init.js` with vault-local AGENTS, getting-started, dashboard, CSS, graph/app/appearance, starter canvases, more templates.
3. Workflow scripts/tests: add `scripts/lib/slug.js`, `scripts/wiki-ingest.js`, `scripts/wiki-query.js`, `scripts/wiki-research.js`, `tests/test-workflows.js`; update `tests/index.js`.
4. Canvas/lint: extend `scripts/wiki-canvas.js`, `scripts/wiki-lint.js`, and their tests/docs.
5. Docs: update README, AGENTS, spec/references after code shape is known.

## Verification

Primary:

```powershell
node tests\index.js
node --test tests
```

Use same-process aggregator as accepted fallback if `node --test tests` fails with `spawn EPERM` in Windows sandbox.

Also run `node --check` on changed scripts and a manual smoke covering init -> ingest -> query save -> research report -> canvas -> lint.
