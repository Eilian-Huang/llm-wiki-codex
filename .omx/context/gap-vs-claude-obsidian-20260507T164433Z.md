# Gap vs claude-obsidian

## Task

Assess where the current Codex-native Obsidian wiki companion still differs from `claude-obsidian`.

## Desired Outcome

Produce a grounded gap assessment and a prioritized plan that keeps `claude-obsidian` as the structural trunk while preserving the prior decisions around named vaults, write-through research, and first-version scope.

## Known Facts / Evidence

- Current repo has a Codex plugin manifest, one `skills/wiki` router, reference docs, zero-dependency Node maintenance scripts, and fixture tests.
- Current deterministic scripts cover registry resolution, vault init, index generation, structural lint, and simple file-node canvas creation.
- Current `/wiki research`, `/wiki query`, and `/wiki ingest` are mostly instruction contracts, not runnable orchestration implementations.
- `claude-obsidian` ships 11 skills: `wiki`, `wiki-ingest`, `wiki-query`, `wiki-lint`, `save`, `autoresearch`, `canvas`, `wiki-fold`, `defuddle`, `obsidian-bases`, and `obsidian-markdown`.
- `claude-obsidian` also ships command files, agent prompts, hooks, Obsidian settings, CSS snippets, preinstalled plugin metadata, setup scripts, seeded wiki pages, canvases, dashboards, and DragonScale helpers.
- Prior ADRs intentionally deferred some live Obsidian integration: Local REST API, MCP, GUI automation, community plugin installation, full audit, and deferred command families.

## Constraints

- Keep `claude-obsidian` vault shape as trunk.
- Keep `/wiki init`, not `/wiki scaffold`.
- Keep `--wiki nutrition` as named-vault resolution, not a topic folder.
- Do not add npm dependencies in the first version without an explicit decision.
- First-version scripts remain deterministic filesystem maintenance, while agentic synthesis stays in skill instructions unless explicitly implemented.

## Unknowns / Open Questions

- Whether the next milestone should target parity with `claude-obsidian` UX first, or runnable research/ingest automation first.
- Whether to reintroduce separate Codex skills for `wiki-ingest`, `wiki-query`, `wiki-lint`, `save`, `autoresearch`, and `canvas`, or keep a single `/wiki` router with richer references.
- Whether DragonScale should remain future/optional or become a near-term parity target.

## Likely Touchpoints

- `skills/wiki/SKILL.md`
- `skills/wiki/references/*.md`
- `scripts/wiki-init.js`
- `scripts/wiki-canvas.js`
- `scripts/wiki-lint.js`
- `scripts/wiki-index.js`
- `README.md`
- `AGENTS.md`
- `.codex-plugin/plugin.json`
