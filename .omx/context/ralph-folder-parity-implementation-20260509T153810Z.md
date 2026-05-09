# Ralph Folder Parity Implementation Snapshot

## Task Statement

Implement the remaining first-version folder parity follow-ups after the `claude-obsidian` folder sweep, using a main orchestrator plus scoped subagents.

## Desired Outcome

- Keep the product root Codex-native.
- Finish the core first-version follow-ups from `.omx/plans/2026-05-09-claude-obsidian-folder-parity.md`.
- Preserve existing command decisions: `/wiki` namespace, `/wiki init`, `/wiki query` save-offer flow, no query save/no-save flags.
- Verify with the deterministic Node test suite.

## Known Facts

- `claude-obsidian` is the structural trunk.
- `llm-wiki` is the research capability donor.
- `/wiki init` already generates vault-local `.raw/`, `.obsidian/`, `_templates/`, `_attachments/`, `wiki/`, and vault-local `AGENTS.md`.
- `.vault-meta/` is deferred to DragonScale v2.
- `.claude-plugin/` and `.windsurf/` are not first-version root surfaces.
- Existing tests pass with `node tests/index.js`.

## Constraints

- Do not add new npm dependencies.
- Keep scripts zero-dependency Node standard library.
- Use Codex skills as the product command surface.
- Do not reintroduce `/wiki scaffold`, query save/no-save flags, separate `/save`, or separate `/autoresearch`.
- Do not copy community Obsidian plugin bundles, workspace state, or demo vault content into product root.
- Do not stage or commit unless explicitly requested.

## Current Open Implementation Items

1. Add first-version helper skills/references:
   - `obsidian-markdown`
   - `obsidian-bases`
   - `skills/wiki/references/frontmatter.md`
   - `skills/wiki/references/css-snippets.md`
   - optional `defuddle` URL-cleaning guidance
   - wire `wiki-ingest` to optional defuddle guidance without adding a dependency
2. Add golden snapshot tests for init-generated vault templates/assets so changes are intentional and reviewable.

## Likely Touchpoints

- `skills/`
- `skills/wiki/references/`
- `skills/wiki-ingest/SKILL.md`
- `scripts/wiki-init.js`
- `tests/`
- `.omx/plans/2026-05-09-claude-obsidian-folder-parity.md`
- `docs/spec.md` if behavior boundaries need clarification

## Orchestration Plan

- Main orchestrator owns shared decisions, plan updates, and final verification.
- Subagent A owns helper skills and references only.
- Subagent B owns init snapshot testing only.
- Main orchestrator integrates, resolves overlaps, runs tests, and requests final review.
