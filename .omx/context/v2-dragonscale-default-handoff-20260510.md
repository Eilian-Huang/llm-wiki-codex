# V2 DragonScale Default Handoff

## Objective

Implement V2 DragonScale as a default-on, vault-local, Codex-only memory layer for `llm-wiki-codex`.

## Product Decisions

- Product is Codex-only. Do not add multi-runtime packaging, `.claude-plugin/`, `.windsurf/`, generated prompt mirrors, `CLAUDE.md`, or `GEMINI.md`.
- DragonScale is default-on in V2.
- V1 compatibility tests may still need init without `.vault-meta/`, but the V2 default user-facing init path provisions DragonScale state.
- DragonScale must stay vault-local. It can create `.vault-meta/`, but must not modify global Obsidian settings or install community plugins.
- Address assignment is single-writer and should be owned by parent operations, not parallel source-processing subagents.
- Semantic tiling is dependency-aware. Missing local embeddings should be reported as skipped, not as a hard lint failure.

## Current Repo Shape

- Branch: `codex/v2-dragonscale-default`.
- Core scripts: `scripts/wiki-init.js`, `scripts/wiki-ingest.js`, `scripts/wiki-lint.js`, `scripts/wiki-research.js`, `scripts/wiki-index.js`.
- Existing helpers: `scripts/lib/fs.js`, `scripts/lib/frontmatter.js`, `scripts/lib/links.js`, `scripts/lib/slug.js`, `scripts/lib/vault.js`.
- Existing operation skills: `skills/wiki`, `skills/wiki-ingest`, `skills/wiki-query`, `skills/wiki-research`, `skills/wiki-lint`, `skills/wiki-canvas`.
- Existing tests use `node:test`; run `node tests/index.js` and `node --test tests`.

## Already Updated In This Branch

- `docs/adr/0021-ship-codex-plugin-primary-with-portable-protocol-fallback.md`: Codex-only boundary hardened.
- `docs/adr/0026-enable-dragonscale-by-default-in-v2.md`: new decision that DragonScale is default-on in V2.
- `CONTEXT.md`, `PLAN.md`, `docs/spec.md`, and operation skills have initial language updates for DragonScale default.

## Implementation Split

Use independent subagents with disjoint write scopes:

1. DragonScale core helper:
   - Owns `scripts/lib/dragonscale.js`, `scripts/wiki-dragonscale.js`, and `tests/test-dragonscale.js`.
2. Init/ingest integration:
   - Owns `scripts/wiki-init.js`, `scripts/wiki-ingest.js`, `tests/test-init.js`, `tests/test-workflows.js`.
3. Lint integration:
   - Owns `scripts/wiki-lint.js`, `tests/test-lint.js`.
4. Skills/docs:
   - Owns `skills/wiki*`, `skills/wiki/references/dragonscale.md`, README/install/spec/AGENTS docs.

The orchestrator owns `tests/index.js`, plan status, conflict resolution, final test runs, and final review.

## Verification

Run:

```powershell
node tests/index.js
node --test tests
```

Also run:

```powershell
rg -n "/wiki scaffold|--save|--no-save" README.md AGENTS.md docs/spec.md docs/install-guide.md skills .codex-plugin
```

Expected: no forbidden first-version command/query surfaces.
