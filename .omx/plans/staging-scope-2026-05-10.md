# Staging Scope

This file records what should be staged for the first product commit after the folder parity implementation work.

## Stage By Default

Product package and runtime contract:

- `.gitignore`
- `.gitattributes`
- `.codex-plugin/plugin.json`
- `AGENTS.md`
- `CONTEXT.md`
- `PLAN.md`
- `README.md`
- `LICENSE`

Product docs:

- `docs/spec.md`
- `docs/install-guide.md`
- `docs/adr/**/*.md`

Codex skills:

- `skills/**/*.md`

Deterministic helper scripts:

- `scripts/**/*.js`

Tests and fixtures:

- `tests/**/*.js`
- `tests/fixtures/**`

Durable OMX planning context:

- `.omx/context/**/*.md`
- `.omx/plans/**/*.md`

## Do Not Stage By Default

Reference projects:

- `claude-obsidian/`
- `llm-wiki/`

Runtime and local state:

- `.omx/logs/`
- `.omx/state/`
- `.omx/metrics.json`
- `.omx/tmux-hook.json`

Review-only artifacts:

- `.omx/artifacts/`

Dependency/build/local files:

- `node_modules/`
- `dist/`
- `build/`
- `coverage/`
- `.env*`
- `vaults.json`

## Rationale

The first commit should contain the reusable Codex-native wiki product, not the local reference checkouts or agent runtime state. Durable planning files are kept because this repo uses `.omx/plans/` and `.omx/context/` as implementation memory and decision handoff artifacts.

## Suggested Non-Destructive Review Commands

```powershell
git -c safe.directory=D:/Code/llm-wiki-codex status --short --untracked-files=all
git -c safe.directory=D:/Code/llm-wiki-codex status --ignored --short
```

## Suggested Staging Command

Run only after reviewing the scope:

```powershell
git -c safe.directory=D:/Code/llm-wiki-codex add .gitattributes .gitignore .codex-plugin AGENTS.md CONTEXT.md PLAN.md README.md LICENSE docs scripts skills tests .omx/context .omx/plans
```
