# V2 Research And Setup Continuation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the highest-value V2 experience gaps after DragonScale default-on: a Codex-only first-run helper and a deterministic local research orchestrator baseline.

**Architecture:** Keep the Codex plugin and zero-dependency Node helper model. Do not add multi-runtime packaging or live Obsidian automation. Add a setup helper that registers and initializes named vaults in one flow, and extend research helpers so `/wiki research` has a testable orchestration substrate for local sources, multi-lane plans, DragonScale boundary suggestions, and V2 address-safe report writes.

**Tech Stack:** Node.js standard library, `node:test`, existing frontmatter/link/vault helpers, existing wiki ingest/index/lint helpers, DragonScale vault-local metadata.

---

## Requirements Summary

- Product remains Codex-only.
- No `.claude-plugin/`, `.windsurf/`, generated prompt mirrors, `CLAUDE.md`, `GEMINI.md`, or multi-runtime setup.
- `AGENTS.md` remains only the portable fallback protocol.
- Keep `/wiki` as the canonical command language and `/wiki init` as the setup command.
- Keep query write-back as save-offer behavior; do not add public `--save` or `--no-save` query flags.
- DragonScale remains default-on for the user-facing V2 init/setup path.
- Missing live web/embedding dependencies must be represented as skipped or agentic follow-up, not as a deterministic baseline failure.

## Decision Drivers

1. Reduce setup friction without expanding packaging scope.
2. Convert `/wiki research` from mostly skill contract into a local, testable orchestration substrate.
3. Preserve V2 lint correctness when research and query create compiled pages in DragonScale-enabled vaults.

## Implementation Tasks

### Task 1: Codex-only First-run Helper

**Files:**
- Create: `scripts/wiki-setup.js`
- Create: `tests/test-setup.js`
- Modify: `README.md`
- Modify: `docs/install-guide.md`
- Modify: `skills/wiki/SKILL.md`

- [x] Implement a zero-dependency CLI:
  - `node scripts/wiki-setup.js --wiki <name> --vault <absolute-path> --title "<title>"`
  - optional `--registry <path>`
  - optional `--default`
  - optional `--no-dragonscale` for compatibility tests and migrations only
- [x] Write/update `vaults.json` idempotently with absolute paths only.
- [x] Run init, index, lint, and DragonScale status as one setup flow.
- [x] Preserve existing registry entries and existing vault files.
- [x] Add tests for new registry creation, entry merge, default alias behavior, and `--no-dragonscale`.

### Task 2: DragonScale Address-safe Query And Research Writes

**Files:**
- Modify: `scripts/lib/dragonscale.js`
- Modify: `scripts/wiki-query.js`
- Modify: `scripts/wiki-research.js`
- Modify: `tests/test-workflows.js`

- [x] Add shared helper behavior for reusing or reserving compiled-page addresses and updating `.raw/.manifest.json.address_map`.
- [x] Ensure saved query pages in DragonScale-enabled vaults get stable addresses.
- [x] Ensure research reports in DragonScale-enabled vaults get stable addresses.
- [x] Preserve V1 behavior when `.vault-meta/` is absent.
- [x] Add tests proving lint stays clean after query save and report write in a DragonScale-enabled vault.

### Task 3: Local Research Orchestrator Baseline

**Files:**
- Modify: `scripts/wiki-research.js`
- Create: `tests/test-research-orchestrator.js`
- Modify: `skills/wiki-research/SKILL.md`
- Modify: `skills/wiki/references/research.md`
- Modify: `skills/wiki/references/dragonscale.md`

- [x] Add research lane planning:
  - default lanes: academic, technical, applied, trends, contrarian
  - deep lanes add: historical, adjacent, data
  - source budget is explicit and deterministic
  - DragonScale boundary suggestions are included when available
- [x] Add local-source orchestration:
  - `node scripts/wiki-research.js --vault <vault> plan --topic "<topic>" [--deep] [--sources N] [--json]`
  - `node scripts/wiki-research.js --vault <vault> run-local --topic "<topic>" --source <file> [--source <file> ...] [--deep] [--summary "<summary>"] [--json]`
- [x] `run-local` must ingest each file, preserve raw provenance, compile source pages, write one report, refresh index/log/hot, and remain lint-compatible.
- [x] The deterministic local runner should not pretend to do live web research. It should document missing live source gathering as the agentic layer's responsibility.

### Task 4: Docs, Plan, And Verification Integration

**Files:**
- Modify: `PLAN.md`
- Modify: `CONTEXT.md`
- Modify: `docs/spec.md`
- Modify: `tests/index.js`
- Create: optional `.omx/artifacts/v2-research-and-setup-summary-2026-05-10.html`

- [x] Update product language for the new setup helper and research substrate.
- [x] Add new test files to `tests/index.js`.
- [x] Run:
  - `node tests/index.js`
  - `node --test tests`
  - `git -c safe.directory=D:/Code/llm-wiki-codex diff --check`
  - forbidden-surface scan for `/wiki scaffold`, public query save flags, and non-Codex packaging.

## Acceptance Criteria

- A new user can create/update a named registry entry and initialize a DragonScale-enabled vault with one Codex-only helper command.
- The setup helper is idempotent and does not overwrite existing vault files.
- DragonScale-enabled query and research pages carry stable `c-NNNNNN` addresses and manifest `address_map` entries.
- `/wiki research` has a deterministic local-source orchestration path with lane planning and report write-through behavior.
- All deterministic tests pass in both same-process and `node:test` modes.
- Active docs and skills do not reintroduce forbidden command or packaging surfaces.

## Risks And Mitigations

- **Risk:** Setup helper becomes another packaging layer.
  **Mitigation:** Keep it a Node utility script only; no plugin mirrors or editor-specific files.
- **Risk:** Local research runner is mistaken for live autonomous web research.
  **Mitigation:** Name and docs must describe it as a deterministic local-source substrate; live gathering remains agentic.
- **Risk:** DragonScale lint fails after report/query writes.
  **Mitigation:** Address reservation and manifest map updates become shared write behavior for compiled pages.
- **Risk:** Parallel implementation conflicts on shared docs/tests.
  **Mitigation:** Keep worker write scopes disjoint; orchestrator owns shared integration files.
