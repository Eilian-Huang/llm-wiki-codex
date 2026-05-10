# V2 Research And Setup Handoff

## Objective

Implement the next V2 slice after DragonScale default-on: a Codex-only first-run helper and a deterministic local research orchestrator baseline.

## Current Branch

`codex/v2-dragonscale-default`

## Non-negotiable Product Boundaries

- Product is Codex-only.
- Do not add `.claude-plugin/`, `.windsurf/`, generated prompt mirrors, `CLAUDE.md`, `GEMINI.md`, or multi-runtime setup.
- Keep `/wiki` as the only command namespace.
- Keep `/wiki init`, not scaffold.
- Keep query save behavior as an offer. Do not add public query `--save` or `--no-save` flags.
- DragonScale is default-on in V2.
- `AGENTS.md` remains portable protocol fallback only.

## Implementation Split

1. First-run helper:
   - Create `scripts/wiki-setup.js`.
   - Create `tests/test-setup.js`.
   - Own only setup helper behavior and targeted docs for install/setup.

2. Research/address substrate:
   - Modify `scripts/lib/dragonscale.js`, `scripts/wiki-query.js`, `scripts/wiki-research.js`.
   - Create `tests/test-research-orchestrator.js`.
   - Add address-safe query/research writes and local-source research orchestration.

3. Orchestrator integration:
   - Update `PLAN.md`, `CONTEXT.md`, `docs/spec.md`, `tests/index.js`.
   - Resolve conflicts, run full verification, and optionally generate an HTML summary artifact.

## Required Verification

```powershell
node tests\index.js
node --test tests
git -c safe.directory=D:/Code/llm-wiki-codex diff --check
rg -n "/wiki scaffold|--save|--no-save|\.claude-plugin|\.windsurf|CLAUDE\.md|GEMINI\.md" README.md AGENTS.md CONTEXT.md PLAN.md docs skills .codex-plugin
```

The `rg` command may return documented rejected alternatives in ADRs/context. It must not reveal an active command example or product surface that violates the boundaries.
