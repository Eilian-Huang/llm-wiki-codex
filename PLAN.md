# Codex-native Obsidian Wiki Companion Historical Implementation Plan

> Current roadmap entry point: [ROADMAP.md](ROADMAP.md).
>
> This file is retained as implementation history and detailed first-version planning context. Do not treat it as the active high-level roadmap; use `ROADMAP.md` for current sequencing and future feature priority.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Codex plugin that maintains named Obsidian wiki vaults with `/wiki init`, research, query, ingest, lint, and canvas workflows.

**Architecture:** Use a Codex plugin as the primary runtime, backed by zero-dependency Node utility scripts for deterministic file operations. Keep claude-obsidian's vault structure, add llm-wiki-style multi-agent research/provenance, and use fixture structural tests as the verification layer.

**Tech Stack:** Codex plugin metadata, Agent Skills markdown, Node.js standard library, Markdown/YAML-like frontmatter parsing with controlled schemas, Obsidian `.canvas` JSON.

## Current V2 Direction

V2 is tracked in `.omx/plans/2026-05-10-v2-dragonscale-default.md` with the compressed execution handoff in `.omx/context/v2-dragonscale-default-handoff-20260510.md`.

- DragonScale is default-on for V2, not a manual optional add-on.
- Product remains Codex-only; multi-runtime packaging is explicitly rejected.
- V2 implementation targets vault-local `.vault-meta/`, deterministic addresses, DragonScale-aware lint, extractive folds, boundary-first research suggestions, and dependency-aware semantic tiling skip semantics.
- V2 keeps V1 compatibility for tests and migrations, but the default user-facing init path now provisions `.vault-meta/`; first-version lint remains structural/provenance-only when DragonScale state is absent.

V2 continuation is tracked in `.omx/plans/2026-05-10-v2-research-and-setup.md` with the compressed execution handoff in `.omx/context/v2-research-and-setup-handoff-20260510.md`.

- Add a Codex-only first-run helper that registers a named vault and initializes it in one flow.
- Add a deterministic local-source research orchestration substrate for `/wiki research`.
- Make query and research writes address-safe in DragonScale-enabled vaults.
- Keep live web source gathering in the agentic layer; deterministic scripts must not pretend to perform live autonomous research.

## Current Folder Parity Boundary

The 2026-05-09 folder sweep resolved how the `claude-obsidian` reference folders map into this Codex-native product.

- Keep the product root Codex-native: `.codex-plugin/`, `skills/`, `scripts/`, `tests/`, `docs/`, `README.md`, `AGENTS.md`, and `CONTEXT.md`.
- Generate vault-local assets through `/wiki init`: `.raw/`, `.obsidian/`, `_templates/`, `_attachments/`, `wiki/`, and vault-local agent instructions.
- Absorb `commands/`, `agents/`, `bin/`, and `hooks/` into Codex skills, deterministic Node scripts, docs, and explicit operation closeouts instead of copying those folders.
- Do not ship a populated product-root `wiki/`; keep reference wiki content as optional future example material.
- Enable DragonScale by default in V2: `.vault-meta/`, deterministic addresses, fold logic, DragonScale lint, boundary-first research, and dependency-aware semantic tiling.
- Do not port `.claude-plugin/`, `.windsurf/`, generated prompt mirrors, or multi-runtime packaging generators; this project is Codex-only with `AGENTS.md` as the portable fallback.
- Current closure work added first-version Obsidian helper references and golden snapshot tests for init-generated vault assets.

---

## File Structure

- Create `.codex-plugin/plugin.json`: Codex plugin metadata.
- Create `skills/wiki/SKILL.md`: `/wiki` router and workflow contract.
- Create `skills/wiki/references/commands.md`: command syntax and routing examples.
- Create `skills/wiki/references/vault-structure.md`: vault layout, frontmatter, dual-link rules.
- Create `skills/wiki/references/research.md`: multi-agent research protocol.
- Create `skills/wiki/references/query.md`: save-offer query workflow.
- Create `skills/wiki/references/lint.md`: structural provenance lint rules.
- Create `skills/wiki/references/canvas.md`: file canvas rules.
- Create `scripts/lib/fs.js`: path, mkdir, read, write, JSON helpers.
- Create `scripts/lib/frontmatter.js`: controlled frontmatter parse/stringify helpers.
- Create `scripts/lib/links.js`: wikilink and Markdown link extraction/resolution.
- Create `scripts/lib/vault.js`: named vault registry resolution and vault path validation.
- Create `scripts/wiki-registry.js`: CLI for reading and validating vault registry.
- Create `scripts/wiki-init.js`: creates vault-local structure.
- Create `scripts/wiki-index.js`: regenerates indexes from compiled pages.
- Create `scripts/wiki-lint.js`: structural provenance lint CLI.
- Create `scripts/wiki-canvas.js`: creates/updates `.canvas` files.
- Create `tests/fixtures/golden-vault/`: valid initialized vault.
- Create `tests/fixtures/broken-vaults/`: broken fixtures for lint rules.
- Create `tests/test-registry.js`, `tests/test-init.js`, `tests/test-index.js`, `tests/test-lint.js`, `tests/test-canvas.js`: Node test files using `node:test`.
- Create `README.md`: install, registry setup, commands, verification.
- Create `AGENTS.md`: portable fallback protocol derived from the Codex skill.

---

### Task 1: Project Skeleton And Plugin Metadata

**Files:**
- Create: `.codex-plugin/plugin.json`
- Create: `skills/wiki/SKILL.md`
- Create: `README.md`
- Modify: `AGENTS.md`

- [ ] **Step 1: Create Codex plugin metadata**

Create `.codex-plugin/plugin.json` with this shape:

```json
{
  "name": "llm-wiki-codex",
  "display_name": "LLM Wiki Codex",
  "version": "0.1.0",
  "description": "Codex-native Obsidian wiki companion with named vaults, write-through research, query, ingest, lint, and canvas workflows."
}
```

- [ ] **Step 2: Create the `/wiki` router skill**

Create `skills/wiki/SKILL.md` with frontmatter:

```md
---
name: wiki
description: >
  Codex-native Obsidian wiki companion. Routes /wiki, /wiki init,
  /wiki research, /wiki query, /wiki ingest, /wiki lint, and /wiki canvas.
  Resolves named vaults from ~/.config/llm-wiki-codex/vaults.json.
---
```

The body must route only the first-version command set and explicitly say deferred commands are out of scope.

- [ ] **Step 3: Write README command contract**

Document registry setup, the seven first-version commands, the vault structure, and the verification command:

```powershell
node --test tests
```

- [ ] **Step 4: Verify metadata and docs exist**

Run:

```powershell
Test-Path .codex-plugin/plugin.json; Test-Path skills/wiki/SKILL.md; Test-Path README.md
```

Expected: three `True` lines.

---

### Task 2: Shared Zero-dependency Script Library

**Files:**
- Create: `scripts/lib/fs.js`
- Create: `scripts/lib/frontmatter.js`
- Create: `scripts/lib/links.js`
- Test: `tests/test-frontmatter.js`
- Test: `tests/test-links.js`

- [ ] **Step 1: Implement filesystem helpers**

`scripts/lib/fs.js` exports:

```js
const fs = require("node:fs");
const path = require("node:path");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readText(file) {
  return fs.readFileSync(file, "utf8");
}

function writeText(file, text) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, text, "utf8");
}

function readJson(file) {
  return JSON.parse(readText(file));
}

function writeJson(file, value) {
  writeText(file, `${JSON.stringify(value, null, 2)}\n`);
}

module.exports = { ensureDir, readText, writeText, readJson, writeJson };
```

- [ ] **Step 2: Implement controlled frontmatter parser**

`scripts/lib/frontmatter.js` must parse only frontmatter this product writes: strings, arrays, and simple nested `provenance.raw` arrays. Invalid or missing frontmatter returns `{ data: {}, body: text, hasFrontmatter: false }`.

- [ ] **Step 3: Implement link extraction**

`scripts/lib/links.js` exports:

```js
function extractWikiLinks(markdown) {}
function extractMarkdownLinks(markdown) {}
function normalizeObsidianTarget(target) {}
module.exports = { extractWikiLinks, extractMarkdownLinks, normalizeObsidianTarget };
```

`[[Creatine]]` returns target `Creatine`; `[[Creatine|Creatine monohydrate]]` returns target `Creatine`.

- [ ] **Step 4: Add Node tests for parser and links**

Use `node:test` and `node:assert/strict`. Include tests for frontmatter with `provenance.raw`, dual links, alias wikilinks, and ignored external Markdown links.

- [ ] **Step 5: Run library tests**

Run:

```powershell
node --test tests/test-frontmatter.js tests/test-links.js
```

Expected: all tests pass.

---

### Task 3: Vault Registry Resolution

**Files:**
- Create: `scripts/lib/vault.js`
- Create: `scripts/wiki-registry.js`
- Test: `tests/test-registry.js`

- [ ] **Step 1: Implement registry path resolution**

`scripts/lib/vault.js` exports:

```js
function defaultRegistryPath(env = process.env) {}
function loadRegistry(registryPath) {}
function resolveVault({ wiki, registryPath, cwd }) {}
module.exports = { defaultRegistryPath, loadRegistry, resolveVault };
```

On Windows, `defaultRegistryPath()` resolves under `%USERPROFILE%\.config\llm-wiki-codex\vaults.json`. On POSIX, it resolves under `$HOME/.config/llm-wiki-codex/vaults.json`.

- [ ] **Step 2: Implement registry CLI**

`scripts/wiki-registry.js` supports:

```text
node scripts/wiki-registry.js resolve --wiki nutrition --registry <path>
node scripts/wiki-registry.js validate --registry <path>
```

Resolve prints the absolute vault path. Validate exits nonzero when `default` is missing or a vault path is not absolute.

- [ ] **Step 3: Add registry tests**

Test valid default resolution, explicit `--wiki nutrition`, missing alias, and relative path rejection.

- [ ] **Step 4: Run registry tests**

Run:

```powershell
node --test tests/test-registry.js
```

Expected: all tests pass.

---

### Task 4: `/wiki init` Vault-local Creation

**Files:**
- Create: `scripts/wiki-init.js`
- Create: `tests/test-init.js`
- Create fixture output during tests under a temp directory only.

- [ ] **Step 1: Implement init CLI**

`scripts/wiki-init.js` supports:

```text
node scripts/wiki-init.js --vault <absolute-path> --title "Nutrition Wiki"
```

It creates `.raw/`, `_templates/`, `_attachments/`, `.obsidian/`, and all first-version `wiki/` directories. It writes `wiki/index.md`, `wiki/hot.md`, `wiki/log.md`, `wiki/overview.md`, `_templates/source.md`, `_templates/concept.md`, `_templates/question.md`, and `.raw/.manifest.json`.

- [ ] **Step 2: Preserve user files**

If a target file exists, init must not overwrite it. It may create missing files and directories.

- [ ] **Step 3: Add init tests**

Tests must assert all required paths exist, `.raw/.manifest.json` is valid JSON, and a pre-existing `wiki/hot.md` remains unchanged.

- [ ] **Step 4: Run init tests**

Run:

```powershell
node --test tests/test-init.js
```

Expected: all tests pass.

---

### Task 5: Index Generation

**Files:**
- Create: `scripts/wiki-index.js`
- Test: `tests/test-index.js`
- Fixture: `tests/fixtures/golden-vault/`

- [ ] **Step 1: Build index generator**

`scripts/wiki-index.js` supports:

```text
node scripts/wiki-index.js --vault <absolute-path>
```

It scans compiled wiki directories, reads compiled frontmatter, and rewrites `wiki/index.md` plus sub-indexes for `sources`, `entities`, `concepts`, `comparisons`, `questions`, `domains`, `theses`, and `reports`.

- [ ] **Step 2: Define stable table output**

Each index table uses:

```md
| File | Summary | Tags | Updated |
|------|---------|------|---------|
```

Use `summary` from frontmatter when present; otherwise use the first non-heading body sentence.

- [ ] **Step 3: Add golden index test**

Copy a fixture vault to temp, run index generation, and assert output is byte-stable on a second run.

- [ ] **Step 4: Run index tests**

Run:

```powershell
node --test tests/test-index.js
```

Expected: all tests pass.

---

### Task 6: Structural Provenance Lint

**Files:**
- Create: `scripts/wiki-lint.js`
- Test: `tests/test-lint.js`
- Fixtures: `tests/fixtures/broken-vaults/*`

- [ ] **Step 1: Implement lint CLI**

`scripts/wiki-lint.js` supports:

```text
node scripts/wiki-lint.js --vault <absolute-path>
node scripts/wiki-lint.js --vault <absolute-path> --json
```

Exit `0` for no findings, `1` for findings. JSON output contains:

```json
{
  "ok": false,
  "findings": [
    {
      "code": "missing-frontmatter",
      "severity": "error",
      "file": "wiki/concepts/Creatine.md",
      "message": "Compiled page is missing frontmatter."
    }
  ]
}
```

- [ ] **Step 2: Implement required checks**

Checks: required directories/files, required compiled frontmatter, required raw provenance frontmatter, broken Markdown links, unresolved wikilinks, missing provenance links, stale index, overlong hot cache, orphan compiled pages, and invalid `.raw/.manifest.json`.

- [ ] **Step 3: Add broken fixtures**

Create one fixture per lint code: missing frontmatter, broken link, missing raw provenance, stale index, overlong hot cache, orphan page, manifest mismatch.

- [ ] **Step 4: Run lint tests**

Run:

```powershell
node --test tests/test-lint.js
```

Expected: all tests pass.

---

### Task 7: File Canvas Support

**Files:**
- Create: `scripts/wiki-canvas.js`
- Test: `tests/test-canvas.js`

- [ ] **Step 1: Implement canvas CLI**

`scripts/wiki-canvas.js` supports:

```text
node scripts/wiki-canvas.js --vault <absolute-path> create --name research
node scripts/wiki-canvas.js --vault <absolute-path> add-file --canvas research --file wiki/reports/protein-timing.md
```

Canvas files are written to `wiki/canvases/<name>.canvas`.

- [ ] **Step 2: Use valid Obsidian canvas JSON**

Write JSON with top-level `nodes` and `edges`. File nodes use relative vault paths.

- [ ] **Step 3: Add canvas tests**

Assert the JSON parses, added file nodes reference existing files, and repeated add-file calls do not duplicate nodes.

- [ ] **Step 4: Run canvas tests**

Run:

```powershell
node --test tests/test-canvas.js
```

Expected: all tests pass.

---

### Task 8: Skill References And Workflow Contracts

**Files:**
- Create: `skills/wiki/references/commands.md`
- Create: `skills/wiki/references/vault-structure.md`
- Create: `skills/wiki/references/research.md`
- Create: `skills/wiki/references/query.md`
- Create: `skills/wiki/references/lint.md`
- Create: `skills/wiki/references/canvas.md`
- Modify: `skills/wiki/SKILL.md`

- [ ] **Step 1: Write commands reference**

Document routing for the first-version command set and the deferred commands. Include examples using `/wiki init`, not `/wiki scaffold`.

- [ ] **Step 2: Write vault structure reference**

Document `.raw/`, `wiki/`, frontmatter split, dual links, hot cache, and named vault registry.

- [ ] **Step 3: Write research reference**

Document write-through research, five default lanes, eight deep lanes, credibility review, `.raw/` writes, compiled report writes, hot cache/log/index refresh, and `--plan`.

- [ ] **Step 4: Write query reference**

Document hot-cache-first reading, compiled citations, provenance links, and save-offer behavior without `--save` or `--no-save`.

- [ ] **Step 5: Write lint and canvas references**

Document lint checks and canvas file-only behavior.

- [ ] **Step 6: Update router skill**

`skills/wiki/SKILL.md` should tell Codex which reference to load for each command and should require running the relevant Node script after deterministic writes.

---

### Task 9: Portable Protocol Fallback

**Files:**
- Create or replace: `AGENTS.md`

- [ ] **Step 1: Write portable protocol**

Document the same product rules as the Codex skill: named vaults, init, research, query, ingest, lint, canvas, frontmatter, dual links, hot cache, and first-version non-goals.

- [ ] **Step 2: Keep AGENTS.md runtime-neutral**

Avoid Codex-only plugin installation details inside the portable protocol. Keep concrete commands only where they invoke Node scripts that any capable agent can run.

- [ ] **Step 3: Cross-check against spec**

Run:

```powershell
Select-String -Path AGENTS.md -Pattern "/wiki scaffold|retardmax|inventory command|dataset command"
```

Expected: no matches.

---

### Task 10: End-to-end Verification

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Run all deterministic tests**

Run:

```powershell
node --test tests
```

Expected: all tests pass.

- [ ] **Step 2: Run manual fixture smoke**

Run:

```powershell
$tmp = Join-Path $env:TEMP "llm-wiki-codex-smoke"
if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force }
node scripts/wiki-init.js --vault $tmp --title "Smoke Wiki"
node scripts/wiki-index.js --vault $tmp
node scripts/wiki-lint.js --vault $tmp
node scripts/wiki-canvas.js --vault $tmp create --name research
```

Expected: init creates the vault, index succeeds, lint exits `0`, and `wiki/canvases/research.canvas` exists.

- [ ] **Step 3: Document verification**

Add the exact test and smoke commands to `README.md`.

- [ ] **Step 4: Final git review**

Run:

```powershell
git -c safe.directory=D:/Code/llm-wiki-codex status --short
git -c safe.directory=D:/Code/llm-wiki-codex diff --stat
```

Expected: only intentional product files, docs, scripts, skills, and tests are changed.

---

## Self-review Checklist

- [ ] Every first-version command in `docs/spec.md` has a task in this plan.
- [ ] Deferred commands are listed as non-goals and are not implemented.
- [ ] `/wiki init` is used as the command name; `/wiki scaffold` is not used in product examples.
- [ ] Node scripts use no npm dependencies.
- [ ] Tests use fixtures and `node:test`.
- [ ] Research remains write-through by default.
- [ ] Query uses save-offer behavior, not automatic write-back.
- [ ] Canvas is file-only.
- [ ] Lint is structural/provenance only, not full audit.
