# Current Feature Gap Closure Plan

> Planning artifact only. Do not implement from this file until the user explicitly switches to execution.

**Goal:** Close the remaining user-visible gaps between the current Codex-only implementation and the useful parts of `claude-obsidian`, while preserving the product decisions already made for `llm-wiki-codex`.

**Current baseline:** `master` at `4a14379`, tracked worktree clean except ignored local artifacts/reference checkouts. Current deterministic test baseline is `node tests/index.js` with 43/43 tests passing.

**Non-negotiable product constraints:**

- Product remains Codex-only. Do not add `.claude-plugin/`, `.windsurf/`, generated prompt mirrors, `CLAUDE.md`, `GEMINI.md`, Bash multi-agent setup, or multi-runtime packaging.
- Keep `.codex-plugin/`, `skills/`, `scripts/`, `tests/`, `docs/`, `README.md`, `AGENTS.md`, and `CONTEXT.md` as the product-root shape.
- Keep `/wiki` as the canonical command language and `/wiki init` as setup.
- Keep query write-back as answer-first save offer. Do not add public query `--save` or `--no-save`.
- Keep deterministic scripts zero-dependency unless the user explicitly reopens the dependency policy.
- Live web/source gathering remains agentic. Deterministic scripts may validate, ingest, and file already-acquired sources, but must not pretend to be autonomous live web research.
- DragonScale stays default-on for V2, vault-local, and single-writer for address assignment and manifest mutation.

## Evidence Summary

- The current public command contract includes `/wiki research`, `/wiki query`, `/wiki ingest`, `/wiki lint`, and `/wiki canvas` in `README.md:46` and `docs/spec.md:9-19`.
- DragonScale is now V2 default-on and vault-local in `README.md:70-80`, `docs/spec.md:84`, and `docs/spec.md:210-223`.
- Current deterministic research can plan lanes and run over local source files, but explicitly does not perform live web discovery in `README.md:127-132`, `docs/spec.md:169-171`, `scripts/wiki-research.js:201-202`, and `skills/wiki/references/research.md:24-26`.
- `/wiki research` is still specified as multi-agent write-through research in `docs/spec.md:13`, `docs/spec.md:142-171`, and `skills/wiki-research/SKILL.md:33-44`.
- URL ingest is promised at the product-command level in `docs/spec.md:15`, and the ingest skill discusses URL cleanup in `skills/wiki-ingest/SKILL.md:32-38`, but the deterministic helper currently reads an existing local file path in `scripts/wiki-ingest.js:147-162`.
- `claude-obsidian` has a dedicated defuddle URL-cleaning skill in `claude-obsidian/skills/defuddle/SKILL.md:2-3` and describes automatic URL cleanup in `claude-obsidian/skills/defuddle/SKILL.md:80`.
- DragonScale boundary suggestions exist through the current helper surface in `scripts/lib/dragonscale.js:374` and `scripts/wiki-dragonscale.js:45`, while `claude-obsidian` ships a dedicated boundary scorer in `claude-obsidian/scripts/boundary-score.py:1-20`.
- Semantic tiling is currently dependency-aware skipped behavior in `skills/wiki/references/dragonscale.md:71-75` and `scripts/wiki-lint.js:165-176`; `claude-obsidian` has a fuller tiling helper in `claude-obsidian/scripts/tiling-check.py:1-26`.
- Hook behavior is intentionally not copied: the product uses skill prelude/closeout, while reference hooks document session hot-cache restoration in `claude-obsidian/hooks/README.md:9`.

## Gap Prioritization

### P0 - URL Ingest And Readable Source Preparation

**Why:** This is the clearest command-level mismatch. `/wiki ingest <url|file>` is part of the product contract, but the deterministic helper only accepts local files. This also blocks high-quality research, because live agents need a clean way to preserve fetched pages with provenance.

**Scope:**

- Extend `scripts/wiki-ingest.js` to classify `--source` as either local file or `http(s)` URL.
- Add a zero-dependency URL fetch path using Node built-ins only.
- Store immutable raw web sources under a clear raw subfolder, for example `.raw/articles/`.
- Preserve original URL, retrieval time, content type when known, and cleanup status in raw provenance frontmatter.
- Add best-effort readable text extraction for article-like HTML using conservative built-in parsing. Do not claim parity with the external `defuddle` package.
- Keep original HTML or raw body path available for audit when cleanup fails or is skipped.
- Update `skills/wiki-ingest/SKILL.md`, `skills/wiki/references/research.md`, `README.md`, `docs/install-guide.md`, and `docs/spec.md`.

**Implementation files:**

- Modify `scripts/wiki-ingest.js`
- Possibly add `scripts/lib/readable.js` for conservative HTML-to-text cleanup
- Modify `tests/test-workflows.js` or add `tests/test-url-ingest.js`
- Modify `tests/index.js`
- Modify docs and skill references listed above

**Acceptance criteria:**

- `node scripts/wiki-ingest.js --vault <vault> --source https://example.test/article --title "Article"` can ingest from a URL when provided by a local test HTTP server.
- URL raw files include provenance with `source_url`, `retrieved_at`, `source_type`, and cleanup status.
- Compiled source pages continue to link back to raw provenance.
- DragonScale-enabled vaults still assign stable addresses and update `.raw/.manifest.json.address_map`.
- No live internet is required for tests; tests use a local HTTP fixture server.
- Existing local-file ingest behavior remains unchanged.

**Verification:**

```powershell
node --test tests/test-url-ingest.js
node --test tests/test-workflows.js
node tests/index.js
node --test tests
```

### P1 - Codex-native Live Multi-Agent Research Orchestration

**Why:** This is the largest experience gap versus the desired `llm-wiki`/`claude-obsidian` research behavior. The current substrate can plan and file local-source research, but it does not yet provide a concrete Codex-native lane fan-out, source-candidate contract, merge flow, or failure reporting path for live source gathering.

**Scope:**

- Keep `scripts/wiki-research.js run-local` local-only.
- Add a skill-level orchestration protocol for live `/wiki research`:
  - Parent operation resolves the vault, reads hot/index, and generates the deterministic lane plan.
  - Parent dispatches independent Codex subagents per lane only when useful.
  - Lane agents gather source candidates and return structured lane packets; they do not mutate `.raw/`, `.vault-meta/`, `wiki/index.md`, `wiki/log.md`, or `wiki/hot.md`.
  - Parent validates candidates, ingests accepted sources, files report(s), updates index/log/hot, assigns DragonScale addresses, and runs lint.
- Add a deterministic lane-packet validator/merger so the live research handoff is testable without mocking agents.
- Represent failed, blocked, or low-confidence lanes explicitly in the final report.
- Preserve source counts, candidate rejection reasons, raw provenance paths, and compiled source links.

**Implementation files:**

- Modify `skills/wiki-research/SKILL.md`
- Modify `skills/wiki/references/research.md`
- Modify `skills/wiki/references/dragonscale.md`
- Extend `scripts/wiki-research.js` with one or both helper commands:
  - `validate-lane-packet --packet <file>`
  - `merge-lanes --topic <topic> --packet <file> [--packet <file> ...]`
- Add tests in `tests/test-research-orchestrator.js` or `tests/test-research-lanes.js`
- Update `tests/index.js`, `README.md`, `docs/spec.md`, and `docs/install-guide.md`

**Acceptance criteria:**

- The skill has an explicit live research parent/agent protocol with single-writer closeout rules.
- Lane packet JSON/Markdown contract is documented and validated by a deterministic script.
- `merge-lanes` can take fixture lane packets plus local source files and produce the same lint-clean report path used by current `run-local`.
- Failed or skipped lanes appear in the report as durable follow-ups, not as silent omissions.
- The deterministic tests prove lane merging and closeout behavior without requiring live web.

**Verification:**

```powershell
node --test tests/test-research-orchestrator.js
node --test tests/test-research-lanes.js
node tests/index.js
node --test tests
```

### P1 - Boundary-first No-topic Research UX

**Why:** Current DragonScale boundary data exists, but the user-facing no-topic research flow is not fully surfaced. `claude-obsidian` can use frontier pages as candidates when `/autoresearch` has no topic. The Codex version should expose this as `/wiki research --wiki <name>` candidate selection while preserving user control.

**Scope:**

- Extend `scripts/wiki-research.js plan` to allow missing `--topic` only when DragonScale boundary suggestions are available.
- Return top frontier candidates with score, page, reason, and suggested research angle.
- Update `/wiki research` skill instructions:
  - If topic is missing and boundary candidates exist, present candidates and ask the user to choose or provide a topic.
  - Do not auto-write research from a boundary suggestion without a chosen topic.
  - If DragonScale metadata is absent or boundary is empty, ask for a topic.
- Keep the public namespace `/wiki research`; do not add `/autoresearch`.

**Implementation files:**

- Modify `scripts/wiki-research.js`
- Modify `skills/wiki-research/SKILL.md`
- Modify `skills/wiki/references/research.md`
- Modify `skills/wiki/references/dragonscale.md`
- Add tests in `tests/test-research-orchestrator.js`

**Acceptance criteria:**

- `node scripts/wiki-research.js --vault <vault> plan --json` returns candidate topics instead of throwing when DragonScale boundary candidates exist.
- Missing-topic plan returns a skipped/no-candidates state when no boundary signal exists.
- Skill docs require user selection before write-through research.
- No new command namespace appears in docs or skills.

**Verification:**

```powershell
node --test tests/test-research-orchestrator.js
node tests/index.js
```

### P2 - Semantic Tiling MVP

**Why:** The current implementation honestly reports semantic tiling as skipped, which is correct for the baseline. The remaining gap is a real optional local embedding path that can flag near-duplicate or overlapping compiled pages when dependencies are available.

**Scope:**

- Add a DragonScale tiling helper surface, likely `node scripts/wiki-dragonscale.js --vault <vault> tile --peek` and `tile --report`.
- Default provider should be local-only. If using Ollama, reject non-localhost endpoints unless an explicit opt-in flag exists.
- Cache embeddings in `.vault-meta/tiling-cache.json` and use a lock or safe write pattern.
- Read thresholds from `.vault-meta/tiling-thresholds.json`.
- Exit or report distinct statuses:
  - `available`
  - `skipped-no-provider`
  - `skipped-no-model`
  - `review`
  - `error`
- Integrate lint so tiling findings appear as skipped/review/error without becoming baseline failures when provider is unavailable.

**Implementation files:**

- Modify `scripts/lib/dragonscale.js`
- Modify `scripts/wiki-dragonscale.js`
- Modify `scripts/wiki-lint.js`
- Add `tests/test-dragonscale-tiling.js`
- Update `skills/wiki/references/dragonscale.md`
- Update `docs/spec.md` and `docs/install-guide.md`

**Acceptance criteria:**

- With no local embedding provider, tiling reports a structured skipped status and lint remains baseline-clean.
- With a test stub provider, tiling detects at least one review-threshold pair between fixture pages.
- Tiling report path cannot escape the vault.
- Cache writes are atomic enough for single-process deterministic tests.
- No external npm dependency is introduced.

**Verification:**

```powershell
node --test tests/test-dragonscale-tiling.js
node --test tests/test-lint.js
node tests/index.js
```

### P2 - Research Output Quality And Thesis Mode Without New Command Surface

**Why:** Research reports exist, but the richer `llm-wiki` style of verdicts, caveats, claims, and reusable thesis pages is still thin. The spec already has `wiki/theses/`, but thesis should stay a research output mode, not a new first-version command.

**Scope:**

- Add report sections for:
  - claim table
  - evidence-for/evidence-against
  - confidence and caveats
  - durable follow-ups
  - rejected/low-quality sources
- Add optional `--thesis-title` or report-mode input to `wiki-research.js file-report` and `merge-lanes` if needed.
- Keep generated thesis pages under `wiki/theses/`.
- Do not add `/wiki thesis` unless a future ADR reopens the first-version command set.

**Implementation files:**

- Modify `scripts/wiki-research.js`
- Modify `skills/wiki-research/SKILL.md`
- Modify `skills/wiki/references/frontmatter.md`
- Modify `skills/wiki/references/research.md`
- Add tests in `tests/test-research-orchestrator.js`

**Acceptance criteria:**

- Research reports retain source counts, raw provenance paths, and compiled source links.
- Optional thesis output is address-safe in DragonScale vaults.
- Lint validates thesis/report provenance links.
- No new first-version command appears in docs.

**Verification:**

```powershell
node --test tests/test-research-orchestrator.js
node --test tests/test-lint.js
node tests/index.js
```

### P3 - Codex-local Operation Prelude And Closeout Helper

**Why:** Reference hooks automatically restore hot context and auto-stage wiki state. The Codex version intentionally should not copy Claude hooks, but a small explicit helper could make operations more reliable and easier for future agents to follow.

**Scope:**

- Add a deterministic helper such as `scripts/wiki-operation.js preflight` and `scripts/wiki-operation.js closeout`.
- `preflight` prints compact vault state: hot cache summary, index freshness, DragonScale status, and skipped tiling status.
- `closeout` runs index, lint, optional hot-cache update with a provided message, and emits a machine-readable summary.
- Skills can call these helpers, but existing specific helpers should remain responsible for their own write postconditions.

**Implementation files:**

- Add `scripts/wiki-operation.js`
- Add `tests/test-operation.js`
- Update wiki operation skills and `README.md`

**Acceptance criteria:**

- `preflight` is read-only.
- `closeout` does not overwrite raw sources and does not reserve DragonScale addresses.
- Existing helpers continue to pass tests.
- The helper improves reliability without introducing runtime hooks or auto-commit behavior.

**Verification:**

```powershell
node --test tests/test-operation.js
node tests/index.js
```

### P3 - Curated Example Vault After Reference Removal

**Why:** Current reference checkouts are ignored and may be removed later. A small curated example would preserve onboarding and regression value without shipping the reference project as product root.

**Scope:**

- Add `examples/demo-vault/` or `examples/nutrition-mini-vault/` only if it stays small and product-shaped.
- Include one raw source fixture, one compiled source, one concept, one question, one report, one canvas, and DragonScale metadata.
- Keep it separate from init golden fixtures.
- Do not re-add the large reference `wiki/` as product root.

**Implementation files:**

- Add `examples/<name>/`
- Add README section for examples
- Add a smoke test that lints the example vault if added

**Acceptance criteria:**

- Example vault is small enough to review.
- It demonstrates URL/file ingest, query save, research report, canvas, and DragonScale address shape.
- It is not required for runtime operation.

**Verification:**

```powershell
node scripts/wiki-lint.js --vault examples/<name>
node tests/index.js
```

## Recommended Execution Order

1. **V2.1 branch:** URL ingest plus readable source preparation.
   - This closes the clearest product-contract mismatch and unlocks better research.
2. **V2.1 continuation:** Live multi-agent research orchestration plus lane packet validator/merger.
   - This closes the main user-experience gap while keeping deterministic proof around the merge and filing path.
3. **V2.1 small follow-up:** Boundary-first no-topic research UX.
   - This reuses existing DragonScale boundary work and makes research feel more like the reference.
4. **V2.2 branch:** Semantic tiling MVP.
   - This is valuable, but should follow URL/live research because it has more dependency and local-provider complexity.
5. **V2.3 or V3:** Operation preflight/closeout helper and curated example vault.
   - Helpful for polish and onboarding, but not the largest missing workflow behavior.

## Implementation Handoff Shape

If executing with Codex native subagents, split the first execution wave into disjoint ownership:

- **Executor A: URL ingest helper**
  - Owns `scripts/wiki-ingest.js`, `scripts/lib/readable.js`, URL ingest tests.
- **Executor B: Research lane protocol**
  - Owns `scripts/wiki-research.js`, research-lane tests, lane packet schema.
- **Writer/Executor C: Skills and docs**
  - Owns `skills/wiki-ingest/SKILL.md`, `skills/wiki-research/SKILL.md`, `skills/wiki/references/*.md`, `README.md`, `docs/spec.md`, `docs/install-guide.md`.
- **Verifier D: Regression and product-boundary scan**
  - Owns test execution, forbidden-surface scan, and review of no multi-runtime regressions.

Shared files such as `tests/index.js`, `PLAN.md`, and `CONTEXT.md` should be integrated by the orchestrator after worker outputs are reviewed.

## Risks And Mitigations

- **Risk:** URL cleanup grows into a poor clone of `defuddle`.
  - **Mitigation:** Name it best-effort readable extraction, preserve raw original content, and document skipped/partial cleanup.
- **Risk:** Live research becomes untestable prompt behavior.
  - **Mitigation:** Make lane packet validation and parent merge deterministic, with fixture tests.
- **Risk:** Parallel lane agents corrupt shared vault metadata.
  - **Mitigation:** Lane agents return candidate packets only. Parent operation owns raw writes, address reservation, index/log/hot, and lint.
- **Risk:** Semantic tiling makes local setup brittle.
  - **Mitigation:** Provider absence is a structured skipped status, never a baseline failure.
- **Risk:** New helper surfaces expand the command namespace.
  - **Mitigation:** Keep public commands under `/wiki`; helper scripts are implementation details.
- **Risk:** Reference removal loses useful examples.
  - **Mitigation:** Add a curated small example vault only after runtime gaps are closed.

## Required Verification Before Merge

```powershell
node tests/index.js
node --test tests
git -c safe.directory=D:/Code/llm-wiki-codex diff --check
rg -n "/wiki scaffold|--save|--no-save|\\.claude-plugin|\\.windsurf|CLAUDE.md|GEMINI.md|setup-multi-agent" README.md AGENTS.md docs skills .codex-plugin scripts
```

Expected:

- All deterministic tests pass.
- `diff --check` is clean.
- Forbidden-surface scan finds no active product-surface regressions, except intentional references inside ADR history if the scan scope is expanded to `docs/adr`.
- URL/live research work does not mutate global Obsidian settings or introduce multi-runtime packaging.

## Plan Acceptance Criteria

- The plan identifies only current real gaps, not intentionally rejected reference surfaces.
- Each gap has a concrete implementation surface, test strategy, and product-boundary guardrail.
- The first execution wave is small enough to implement and review without mixing semantic tiling or example-vault polish into URL/live research.
- The plan keeps DragonScale default-on and preserves single-writer address assignment.
- The plan keeps deterministic scripts honest about what is local-only versus live agentic research.
