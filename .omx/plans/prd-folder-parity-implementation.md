# PRD: Folder Parity Implementation Closure

## Goal

Close the remaining first-version implementation follow-ups from the `claude-obsidian` folder parity sweep without widening the product beyond the accepted `/wiki` core.

## Scope

In scope:

- Add first-version Obsidian helper skills and wiki references.
- Add optional defuddle guidance to ingest without adding a required dependency.
- Add golden snapshot coverage for init-generated vault templates/assets.
- Keep all new behavior aligned with the folder parity decisions.

Out of scope:

- DragonScale implementation.
- Root `commands/`, `agents/`, `bin/`, `hooks/`, `.claude-plugin/`, `.windsurf/`, `.obsidian/`, `.raw/`, `.vault-meta/`, or `wiki/` product folders.
- Community Obsidian plugin bundles.
- Live web research tests.
- New npm dependencies.
- Commit/stage operations.

## Acceptance Criteria

- `skills/obsidian-markdown/SKILL.md` exists and gives Codex concise Obsidian syntax guidance.
- `skills/obsidian-bases/SKILL.md` exists and gives Codex concise `.base` dashboard guidance.
- `skills/wiki/references/frontmatter.md` documents raw and compiled metadata boundaries.
- `skills/wiki/references/css-snippets.md` documents generated vault CSS boundaries.
- `skills/wiki-ingest/SKILL.md` mentions optional defuddle-style cleanup without requiring it.
- Init-generated templates/assets have snapshot-style test coverage.
- The active product contract still does not reintroduce `/wiki scaffold`, query save/no-save flags, separate `/save`, or separate `/autoresearch`.
- `node tests/index.js` passes.

## Risks

- Over-porting reference skills could reopen deprecated command surfaces.
- Snapshot tests can become brittle if they include dates or temp paths.
- Multiple agents touching shared docs or tests could create conflicts.

## Ownership

- Main orchestrator owns integration, shared docs/plans, and final verification.
- Helper-reference subagent owns `skills/`.
- Snapshot-test subagent owns `tests/`.
