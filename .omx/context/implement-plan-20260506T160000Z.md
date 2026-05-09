# Ralph Context Snapshot: Implement PLAN.md

## Task Statement

Implement the `PLAN.md` for the Codex-native Obsidian Wiki Companion. Use Codex native sub-agents for independent, bounded implementation lanes where doing so improves throughput.

## Desired Outcome

The repository should contain a working Codex plugin skeleton, `/wiki` skill references, zero-dependency Node utility scripts, fixture-based `node:test` coverage, README documentation, and a portable `AGENTS.md` fallback protocol. The plan's deterministic verification command should pass:

```powershell
node --test tests
```

## Known Facts And Evidence

- The project root is `D:\Code\llm-wiki-codex`.
- `PLAN.md` and `docs/spec.md` are the current source of truth.
- `claude-obsidian/` and `llm-wiki/` are local reference projects and are expected to be removable later.
- The first-version command set is limited to `/wiki`, `/wiki init`, `/wiki research`, `/wiki query`, `/wiki ingest`, `/wiki lint`, and `/wiki canvas`.
- `/wiki init` is the user-facing setup command. Do not introduce `/wiki scaffold` as a product command.
- First-version scripts must use Node.js standard library only.
- Tests should use `node:test` and fixtures, not live web research.

## Constraints

- Preserve unrelated user changes.
- Do not add npm dependencies.
- Use `apply_patch` for manual edits.
- Keep implementation scoped to product files, scripts, skills, fixtures, and docs.
- `AGENTS.md` should become a portable wiki protocol fallback while respecting the active workspace guidance in the current session.

## Unknowns And Risks

- Codex plugin manifest schema may evolve, so keep metadata minimal and compatible.
- Research orchestration is necessarily instruction-driven in the first version; deterministic scripts can only validate and maintain file structure.
- The first implementation may need a follow-up pass for semantic audit/search beyond structural lint.

## Likely Touchpoints

- `.codex-plugin/plugin.json`
- `skills/wiki/SKILL.md`
- `skills/wiki/references/*.md`
- `scripts/lib/*.js`
- `scripts/wiki-*.js`
- `tests/*.js`
- `tests/fixtures/**`
- `README.md`
- `AGENTS.md`
