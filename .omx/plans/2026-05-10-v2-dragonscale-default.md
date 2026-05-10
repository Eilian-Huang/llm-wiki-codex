# DragonScale Default V2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make DragonScale the default V2 memory layer for Codex-only wiki vaults.

**Architecture:** Keep the first-version Codex plugin and zero-dependency Node script architecture. Add vault-local DragonScale state, deterministic page addresses, fold and frontier helpers, and DragonScale-aware lint without adding npm dependencies or runtime packaging for non-Codex tools.

**Tech Stack:** Node.js standard library, `node:test`, Markdown/frontmatter helpers, Obsidian-compatible vault files.

---

## Hard Boundaries

- Product remains Codex-only. Do not add `.claude-plugin/`, `.windsurf/`, `CLAUDE.md`, `GEMINI.md`, generated prompt mirrors, or multi-runtime packaging.
- DragonScale is default-on for V2, but still vault-local. Do not modify global Obsidian settings and do not install community plugins.
- Preserve V1 behavior in tests and migrations where `.vault-meta/` must be absent, but make the default user-facing init path provision DragonScale state.
- Keep deterministic helpers zero-dependency.
- Address assignment is single-writer. Batch subagents may propose pages, but the parent operation owns address allocation and shared manifest mutation.
- Semantic tiling is dependency-aware. Missing local embedding support must produce a skipped status, not a hard baseline failure.

---

## Implementation Split

1. DragonScale core helper: `scripts/lib/dragonscale.js`, `scripts/wiki-dragonscale.js`, `tests/test-dragonscale.js`.
2. Init/ingest integration: `scripts/wiki-init.js`, `scripts/wiki-ingest.js`, `tests/test-init.js`, `tests/test-workflows.js`.
3. Lint integration: `scripts/wiki-lint.js`, `tests/test-lint.js`.
4. Skills/docs: `skills/wiki*`, `skills/wiki/references/dragonscale.md`, README/install/spec/AGENTS docs.
5. Orchestrator: `tests/index.js`, plan checkboxes, conflict resolution, final verification.

---

## Task 1: DragonScale State And Address Helper

**Files:**
- Create: `scripts/lib/dragonscale.js`
- Create: `scripts/wiki-dragonscale.js`
- Test: `tests/test-dragonscale.js`

- [x] Add failing tests for DragonScale init and address allocation.
- [x] Implement `hasDragonScale`, `initDragonScale`, `peekAddress`, `reserveAddress`, `rebuildAddressCounter`, and `readDragonScaleStatus`.
- [x] Implement CLI commands: `init`, `status`, `address --peek`, `address`, and `address --rebuild`.
- [x] Run `node --test tests/test-dragonscale.js`.

Expected behavior:
- `.vault-meta/address-counter.txt` starts at `1`.
- `.vault-meta/legacy-pages.txt` is created without overwriting existing content.
- `.vault-meta/tiling-thresholds.json` contains conservative seed thresholds.
- first reserved address is `c-000001`.
- rebuild scans compiled pages for `address: c-NNNNNN` and sets next counter to max + 1.

---

## Task 2: Init And Ingest Integration

**Files:**
- Modify: `scripts/wiki-init.js`
- Modify: `scripts/wiki-ingest.js`
- Modify: `tests/test-init.js`
- Modify: `tests/test-workflows.js`

- [x] Add V2 init test proving DragonScale state is provisioned when requested.
- [x] Preserve existing V1 snapshot behavior in programmatic tests while making the CLI user path default to DragonScale.
- [x] Add ingest tests proving new compiled pages get stable addresses when `.vault-meta/` exists.
- [x] Preserve existing addresses on repeated ingest of the same compiled page.
- [x] Update `.raw/.manifest.json.address_map` with compiled page to address mappings.
- [x] Run `node --test tests/test-init.js tests/test-workflows.js tests/test-dragonscale.js`.

Expected behavior:
- `initVault(vault, title, { dragonscale: true })` creates `.vault-meta/`.
- `node scripts/wiki-init.js --vault <vault> --title <title>` creates `.vault-meta/` by default.
- `node scripts/wiki-init.js --vault <vault> --title <title> --no-dragonscale` preserves V1-style init behavior.
- Ingest without `.vault-meta/` preserves V1 behavior.
- Ingest with `.vault-meta/` assigns `address: c-000001` to the compiled page.

---

## Task 3: DragonScale Lint

**Files:**
- Modify: `scripts/wiki-lint.js`
- Modify: `tests/test-lint.js`

- [x] Add lint tests for missing address, invalid address, duplicate address, stale counter, and missing address map entry.
- [x] Implement DragonScale lint only when `.vault-meta/address-counter.txt` exists.
- [x] Keep baseline lint stable when `.vault-meta/` is absent.
- [x] Represent dependency-heavy semantic tiling as skipped status, not a baseline failure.
- [x] Run `node --test tests/test-lint.js tests/test-dragonscale.js`.

Expected finding codes:
- `missing-dragonscale-address`
- `invalid-dragonscale-address`
- `duplicate-dragonscale-address`
- `stale-dragonscale-counter`
- `missing-address-map-entry`
- `semantic-tiling-skipped`

---

## Task 4: Fold And Boundary Helpers

**Files:**
- Modify: `scripts/lib/dragonscale.js`
- Modify: `scripts/wiki-dragonscale.js`
- Test: `tests/test-dragonscale.js`

- [x] Add fold dry-run and commit tests.
- [x] Add boundary scoring tests on a small wikilink graph.
- [x] Implement extractive flat fold over the latest `2^k` log entries.
- [x] Implement boundary scoring with JSON output.
- [x] Run `node --test tests/test-dragonscale.js`.

Expected behavior:
- Dry-run emits a deterministic fold id and writes nothing.
- Commit writes `wiki/folds/<fold-id>.md`, updates index, and appends log.
- Repeating the same committed fold exits nonzero with a duplicate message.
- Boundary output is read-only and ranked.

---

## Task 5: Skills And Docs

**Files:**
- Modify: `skills/wiki/SKILL.md`
- Modify: `skills/wiki-ingest/SKILL.md`
- Modify: `skills/wiki-lint/SKILL.md`
- Modify: `skills/wiki-research/SKILL.md`
- Create: `skills/wiki/references/dragonscale.md`
- Modify: `README.md`
- Modify: `docs/install-guide.md`
- Modify: `AGENTS.md`
- Modify: `docs/spec.md`

- [x] Add DragonScale reference docs.
- [x] Route `/wiki` and operation skills to DragonScale V2 behavior.
- [x] Document `.vault-meta/`, address rules, folds, boundary-first research, and semantic tiling skip semantics.
- [x] Keep docs Codex-only and avoid non-Codex packaging.
- [x] Run `node --test tests/test-contract.js`.

---

## Task 6: Full Verification And Cleanup

**Files:**
- Modify: `tests/index.js`
- Modify: this plan as work completes

- [x] Add `tests/test-dragonscale.js` to `tests/index.js`.
- [x] Run `node tests/index.js`.
- [x] Run `node --test tests`.
- [x] Run `rg -n "/wiki scaffold|--save|--no-save" README.md AGENTS.md docs/spec.md docs/install-guide.md skills .codex-plugin`.
- [x] Review `git status --short --untracked-files=all` and `git diff --stat`.
