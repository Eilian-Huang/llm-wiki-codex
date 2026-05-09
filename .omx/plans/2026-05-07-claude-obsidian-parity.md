# Claude Obsidian Parity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the Codex version from a vault-structure MVP toward practical `claude-obsidian` trunk parity by adding operation-specific workflow surfaces, richer vault init assets, deterministic postcondition helpers, and tests.

**Architecture:** Keep `claude-obsidian` as the vault/operation trunk, but keep the Codex-specific command language and named-vault registry. Agentic synthesis remains in skills; zero-dependency Node scripts handle deterministic filesystem writes, indexes, lint, canvas, and testable postconditions.

**Tech Stack:** Codex skills markdown, Node.js standard library, Markdown/frontmatter helpers, Obsidian `.canvas` JSON, `node:test`.

---

## RALPLAN-DR Summary

**Principles**

- Preserve the `claude-obsidian` operating loop, not just its folder names.
- Keep first-version scope bounded: no REST/MCP/GUI/plugin installation.
- Make workflow promises testable through deterministic postconditions.
- Keep write scopes small and reversible; no new npm dependencies.
- Keep `/wiki init`, named `--wiki`, write-through research, and query save-offer decisions.

**Decision Drivers**

- Trunk fidelity: the product must feel closer to `claude-obsidian`.
- Verifiability: new behavior must have local tests without live web or live agents.
- Safety: init remains vault-local and no global Obsidian state is mutated.

**Viable Options**

- **Option A: Documentation-only parity.** Add richer workflow docs and skills, keep scripts unchanged. Low risk, but still leaves product behavior mostly declarative.
- **Option B: Minimal workflow parity.** Add operation-specific skills plus deterministic helper scripts/tests for ingest/query/research postconditions. More work, but aligns with the trunk decision.
- **Option C: Full reference port.** Copy most `claude-obsidian` skills/assets/scripts. Highest visible parity, but brings Claude-specific assumptions and deferred Obsidian/plugin complexity.

**Chosen:** Option B. It restores the missing workflow layer while preserving Codex-first constraints.

---

## Task 1: Operation-Specific Skill Surfaces

**Owner scope:** `skills/wiki*/**`, no script edits.

**Files:**

- Modify: `skills/wiki/SKILL.md`
- Create: `skills/wiki-ingest/SKILL.md`
- Create: `skills/wiki-query/SKILL.md`
- Create: `skills/wiki-research/SKILL.md`
- Create: `skills/wiki-lint/SKILL.md`
- Create: `skills/wiki-canvas/SKILL.md`

- [ ] Add operation-specific skills modeled on `claude-obsidian` but using Codex command names.
- [ ] Keep `/wiki` as the router and status/setup entry.
- [ ] Route `/wiki ingest` to `wiki-ingest`, `/wiki query` to `wiki-query`, `/wiki research` to `wiki-research`, `/wiki lint` to `wiki-lint`, and `/wiki canvas` to `wiki-canvas`.
- [ ] Ensure each operation requires the hot-cache prelude and post-write index/log/hot/lint closeout.
- [ ] Do not reintroduce `/save`, `/autoresearch`, `/wiki scaffold`, `--save`, or `--no-save` as first-version commands.

**Acceptance Criteria**

- `skills/wiki/SKILL.md` says the router delegates to the specific skills.
- Each new skill has valid frontmatter and a concrete workflow.
- A text scan for `/wiki scaffold`, `--save`, and `--no-save` in product docs returns no first-version command usage.

---

## Task 2: Vault Init Minimal Trunk Parity

**Owner scope:** `scripts/wiki-init.js`, `tests/test-init.js`, vault-local generated assets only.

**Files:**

- Modify: `scripts/wiki-init.js`
- Modify: `tests/test-init.js`

- [ ] Extend init to create vault-local `AGENTS.md` with the wiki operating contract.
- [ ] Create `wiki/getting-started.md`.
- [ ] Create `wiki/meta/dashboard.base` and `wiki/meta/dashboard.md`.
- [ ] Create `.obsidian/graph.json`, `.obsidian/app.json`, `.obsidian/appearance.json`, and `.obsidian/snippets/vault-colors.css`.
- [ ] Add starter `wiki/canvases/main.canvas` and `wiki/Wiki Map.canvas` as valid canvas JSON.
- [ ] Add `_templates/entity.md`, `_templates/comparison.md`, and `_templates/report.md`.
- [ ] Preserve existing files with `writeTextIfMissing`.

**Acceptance Criteria**

- Init test asserts the new files exist.
- Existing-file preservation still passes.
- No global Obsidian/plugin installation is introduced.

---

## Task 3: Deterministic Workflow Postcondition Scripts

**Owner scope:** `scripts/wiki-ingest.js`, `scripts/wiki-query.js`, `scripts/wiki-research.js`, helpers if needed, and corresponding tests.

**Files:**

- Create: `scripts/lib/slug.js`
- Create: `scripts/wiki-ingest.js`
- Create: `scripts/wiki-query.js`
- Create: `scripts/wiki-research.js`
- Create: `tests/test-workflows.js`
- Modify: `tests/index.js`

- [ ] Add a shared slug helper.
- [ ] Implement `wiki-ingest.js --vault <path> --source <file> [--title <title>]`.
  - It copies or records the source into `.raw/notes/`.
  - It writes raw provenance frontmatter with `type: raw_source`.
  - It writes a compiled source page in `wiki/sources/` with `provenance.raw`.
  - It updates `.raw/.manifest.json`.
  - It runs index generation.
- [ ] Implement `wiki-query.js --vault <path> save --title <title> --question <text> --answer <text> [--source <compiled-page>] [--raw <raw-path>]`.
  - It writes `wiki/questions/<slug>.md`.
  - It preserves reader citations and raw provenance.
  - It runs index generation.
- [ ] Implement `wiki-research.js --vault <path> file-report --topic <topic> --summary <summary> --source <wiki/sources/page.md>`.
  - It writes `wiki/reports/research-<slug>.md`.
  - It links source/concept/entity sections when available.
  - It runs index generation.
- [ ] Add tests that assert `.raw`, compiled pages, manifest, index, log/hot touchpoints where implemented, and lint compatibility.

**Acceptance Criteria**

- `node tests/index.js` includes and passes workflow tests.
- Scripts use no npm dependencies.
- Generated compiled pages satisfy current `wiki-lint.js` provenance checks.

---

## Task 4: Canvas And Lint Trunk Raise

**Owner scope:** `scripts/wiki-canvas.js`, `scripts/wiki-lint.js`, `tests/test-canvas.js`, `tests/test-lint.js`, canvas/lint docs.

**Files:**

- Modify: `scripts/wiki-canvas.js`
- Modify: `scripts/wiki-lint.js`
- Modify: `tests/test-canvas.js`
- Modify: `tests/test-lint.js`
- Modify: `skills/wiki/references/canvas.md`
- Modify: `skills/wiki/references/lint.md`

- [ ] Extend canvas script with `status`, `add-text`, and `zone`.
- [ ] Make `create` produce a starter title text node plus a General group node.
- [ ] Keep `add-file` idempotent.
- [ ] Add lint checks for empty sections and duplicate wiki filename stems.
- [ ] Document that deeper stale-claim/semantic checks remain future work.

**Acceptance Criteria**

- Canvas tests cover create/status/add-text/zone/add-file idempotency.
- Lint tests cover duplicate stems or empty sections without making current fixtures fail unexpectedly.

---

## Task 5: Protocol, README, And Verification

**Owner scope:** `README.md`, `AGENTS.md`, `docs/spec.md`, selected ADR or references if needed.

**Files:**

- Modify: `README.md`
- Modify: `AGENTS.md`
- Modify: `docs/spec.md`
- Modify: `skills/wiki/references/*.md` only if not owned by another active task.

- [ ] Update README to describe the new operation-specific skills and deterministic helper scripts.
- [ ] Update portable `AGENTS.md` with the richer operation loop.
- [ ] Update spec if needed to distinguish implemented first-version helpers from deferred full automation.
- [ ] Add verification commands and known Windows `node --test tests` fallback.

**Acceptance Criteria**

- README has runnable examples for init, ingest helper, query save helper, research report helper, lint, and canvas.
- Product docs do not claim REST/MCP/plugin install support.
- Product docs still avoid `/wiki scaffold`, `--save`, and `--no-save`.

---

## Verification Plan

Run:

```powershell
node --check scripts\wiki-init.js
node --check scripts\wiki-canvas.js
node --check scripts\wiki-lint.js
node --check scripts\wiki-index.js
node --check scripts\wiki-registry.js
node tests\index.js
node --test tests
```

If `node --test tests` fails with Windows sandbox `spawn EPERM`, report that gap and use `node tests\index.js` as the same-process verification.

Manual smoke:

```powershell
$tmp = Join-Path $env:TEMP "llm-wiki-codex-parity-smoke"
if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force }
node scripts/wiki-init.js --vault $tmp --title "Parity Smoke"
Set-Content -LiteralPath (Join-Path $tmp "sample.md") -Value "# Sample`n`nCreatine supports repeat high-intensity exercise."
node scripts/wiki-ingest.js --vault $tmp --source (Join-Path $tmp "sample.md") --title "Sample Source"
node scripts/wiki-query.js --vault $tmp save --title "Creatine Answer" --question "What is creatine?" --answer "Creatine is represented by the sample source." --source "wiki/sources/sample-source.md"
node scripts/wiki-research.js --vault $tmp file-report --topic "Creatine" --summary "Starter research report." --source "wiki/sources/sample-source.md"
node scripts/wiki-canvas.js --vault $tmp create --name research
node scripts/wiki-canvas.js --vault $tmp add-file --canvas research --file "wiki/reports/research-creatine.md"
node scripts/wiki-lint.js --vault $tmp
```

## ADR

**Decision:** Implement minimal workflow parity instead of a full `claude-obsidian` port.

**Drivers:** Trunk fidelity, deterministic verification, first-version safety.

**Alternatives considered:** Documentation-only parity, full reference port.

**Why chosen:** It closes the visible gap the user flagged while keeping the Codex-native architecture and scoped ADR decisions intact.

**Consequences:** More scripts and skills are added, but each has a narrow role and testable outputs.

**Follow-ups:** DragonScale helpers, defuddle, Obsidian Bases polish, and live REST/MCP integrations remain separate future milestones.

## Agent Staffing

- Executor A: operation-specific skills.
- Executor B: vault init parity.
- Executor C: workflow postcondition scripts/tests.
- Executor D: canvas/lint raise.
- Writer/Executor E: README/AGENTS/spec updates after code surfaces settle.

All implementers must avoid reverting unrelated files and must stay inside their assigned write scope.
