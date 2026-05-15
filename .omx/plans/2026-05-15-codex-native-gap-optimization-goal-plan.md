# Codex-Native Gap And Optimization Goal Plan

Date: 2026-05-15

Status: ready for `/goal` execution

Source artifact: `.omx/artifacts/claude-obsidian-parity-and-codex-opportunities-2026-05-15.html`

## Requirements Summary

The useful `claude-obsidian` parity work from Goals 1-8 is complete for the agreed product boundary. The remaining work is not another one-to-one port. It is a Codex-native improvement wave that should:

- productize the live multi-agent research flow already described in `skills/wiki-research/SKILL.md:49`;
- move research validation beyond structural report shape into source and claim quality;
- use Codex artifacts and optional browser/automation capabilities without making them required runtime dependencies;
- absorb the remaining useful `claude-obsidian` mode and UX ideas without reintroducing rejected surfaces;
- keep the public command language anchored at `/wiki`, matching `docs/spec.md:11`;
- preserve explicit non-goals from `ROADMAP.md:137`, especially no multi-runtime packaging, no Claude/Windsurf prompt mirrors, no public `/autoresearch`, and no implicit hooks.

Evidence baseline:

- `ROADMAP.md:18` records source ingest parity.
- `ROADMAP.md:19` records live research substrate completion.
- `ROADMAP.md:20` records DragonScale default and semantic tiling state support.
- `docs/spec.md:197` defines lane packets and parent-owned merge.
- `docs/spec.md:199` defines richer research report requirements and thesis output mode.
- `docs/spec.md:209` keeps canvas filesystem-first.
- `docs/spec.md:244` defines semantic tiling skip/review/error behavior.
- `docs/spec.md:276` keeps implementation Codex-only and deterministic scripts Node-based.

## Planning Principles

1. Keep `/wiki` as the user-facing namespace. New helpers may be internal scripts or skill references, but they must not create new top-level public command surfaces.
2. Parent operations own shared writes. Subagents may research, inspect, or evaluate, but they must not mutate `.raw/`, `.vault-meta/`, indexes, logs, or hot cache.
3. Codex-specific capabilities are allowed when explicit and optional. Browser, HTML artifacts, goals, and automations can improve the workflow, but the vault must remain usable through files and Node helpers.
4. Prefer testable substrate over fake autonomy. Deterministic scripts should validate packets, capture bundles, dashboards, and quality reports; live judgment remains in skills and agents.
5. Keep every goal independently shippable: one branch, focused files, focused tests, review, commit, fast-forward merge.

## Out Of Scope For This Plan

- Multi-runtime packaging.
- `.claude-plugin/`, `.windsurf/`, `CLAUDE.md`, or `GEMINI.md`.
- Product-root `commands/`, `agents/`, or `hooks/` copied from `claude-obsidian`.
- Public `/save`, `/canvas`, `/autoresearch`, `/wiki thesis`, `/wiki scaffold`, or query `--save` / `--no-save`.
- Automatic Obsidian plugin installation or global Obsidian setting mutation.
- Mock LLM tests that pretend to verify live research quality.

## Execution Model

Run these goals sequentially unless the user explicitly asks for team mode. Each goal should:

1. Create a branch named `codex/goal<N>-<short-name>`.
2. Implement only that goal's file scope.
3. Run focused tests plus the baseline verification.
4. Review the diff before commit.
5. Commit with the repo Lore protocol.
6. Fast-forward merge to `master`.

Baseline verification for every goal:

```powershell
node tests/index.js
node --test tests
git -c safe.directory=D:/Code/llm-wiki-codex diff --check
rg -n "/wiki scaffold|--save|--no-save|\\.claude-plugin|\\.windsurf|CLAUDE.md|GEMINI.md|setup-multi-agent|/autoresearch|/canvas|/save|/wiki thesis" README.md AGENTS.md docs skills .codex-plugin ROADMAP.md PLAN.md
```

Allowed forbidden-surface scan hits: explicit non-goals, ADR history, rejected alternatives, or path references only.

## Goal 9: Codex-Native Live Research Orchestrator Recipe

Objective: turn the existing lane-packet protocol into a repeatable Codex-native research execution recipe that a `/goal` run can follow without improvising the orchestration shape.

Why this is next:

- The substrate exists, but the live run experience still depends on an agent manually reading the protocol and coordinating lanes.
- `skills/wiki-research/SKILL.md:49` already defines parent-owned live multi-agent research.
- `skills/wiki-research/SKILL.md:61` defines the packet schema.
- `skills/wiki-research/SKILL.md:82` defines parent closeout.

Scope:

- Add a dedicated orchestration reference under `skills/wiki-research/references/`.
- Add lane prompt templates for default and deep lanes.
- Add example lane packet fixtures under `tests/fixtures/research-lanes/`.
- Update `skills/wiki-research/SKILL.md` to load the reference for live research.
- Optionally add a dry-run helper mode to `scripts/wiki-research.js` if it can be kept deterministic and local-only.

Acceptance criteria:

- A Codex parent agent has copy-ready prompts for academic, technical, applied, trends, contrarian, historical, adjacent, and data lanes.
- Every lane prompt explicitly forbids direct vault writes and requires JSON packet output.
- The parent merge checklist includes resolve vault, preflight, spawn lanes, validate packets, ingest accepted sources, merge report, closeout, lint.
- Example packets validate with `validate-lane-packet`.
- No public `/autoresearch` command is introduced.

Suggested focused verification:

```powershell
node --test tests/test-research-lanes.js
node --test tests/test-research-orchestrator.js
node tests/index.js
```

Goal-ready objective:

```text
Implement Goal 9 from .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md: Codex-native live research orchestrator recipe with lane prompt templates, parent merge checklist, packet fixtures, tests, and docs, without adding a public /autoresearch command.
```

Recommended staffing:

- Parent/orchestrator: main Codex agent.
- Sidecar review: `critic` or `verifier` for prompt boundary review.
- Implementation: single `executor`; no need for broad team mode unless also changing helper code.

## Goal 10: Research Quality Evaluator

Objective: add a deterministic quality-evaluation layer for research reports, then let Codex reviewers use it to judge source diversity, claim support, caveats, and follow-up quality.

Why this is next:

- Current tests prove structure, not research quality.
- `docs/spec.md:199` requires claim tables, evidence for/against, caveats, confidence, rejected-source notes, and durable follow-ups.
- `skills/wiki-research/SKILL.md:89` repeats those output expectations.

Scope:

- Add a helper such as `scripts/wiki-research.js evaluate-report` or a focused `scripts/wiki-quality.js`.
- Evaluate report structure without pretending to fact-check:
  - claim count;
  - claims with at least one source;
  - evidence-for/evidence-against presence;
  - confidence labels;
  - rejected-source notes;
  - durable follow-ups;
  - source diversity by source page and raw provenance.
- Add a skill reference for agentic quality review that combines deterministic findings with a reviewer judgment pass.
- Add fixtures for strong, weak, and malformed research reports.

Acceptance criteria:

- Helper emits JSON with score bands such as `pass`, `review`, and `fail`.
- It never claims external truth verification.
- Weak reports with claims but no source support are flagged.
- Strong reports with claim/evidence/caveat/follow-up coverage pass.
- `wiki-lint` remains structural; quality evaluation is separate unless a later ADR chooses otherwise.

Suggested focused verification:

```powershell
node --test tests/test-research-quality.js
node tests/index.js
```

Goal-ready objective:

```text
Implement Goal 10 from .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md: research quality evaluator for report claim/source/evidence/follow-up quality, with deterministic JSON output, fixtures, tests, and skill guidance, without pretending to perform external fact checking.
```

Recommended staffing:

- Implementation: `executor`.
- Review: `verifier` for acceptance criteria and `critic` for "does this overclaim quality?".

## Goal 11: Vault Health HTML Dashboard

Objective: turn Codex artifact generation into a first-class vault health view that summarizes preflight, lint, DragonScale, tiling, canvas, and follow-up status.

Why this is next:

- `docs/spec.md:155` defines preflight and closeout helpers.
- `docs/spec.md:159` defines preflight output and closeout boundaries.
- This replaces some Obsidian dashboard/plugin convenience with Codex-native artifact output.

Scope:

- Add a zero-dependency helper such as `scripts/wiki-dashboard.js` or `scripts/wiki-operation.js dashboard`.
- Input: target vault path.
- Output: JSON and optional HTML.
- Include:
  - initialized-vault checks;
  - hot cache summary;
  - index freshness;
  - lint counts;
  - DragonScale status;
  - semantic tiling status;
  - canvas file count and broken canvas references;
  - durable follow-up count when Goal 13 exists, otherwise report "not available".
- Write HTML to a caller-supplied path, preferably `.omx/artifacts/<name>.html` for repo reports or `wiki/meta/<name>.md/html` only when the user explicitly wants it in the vault.

Acceptance criteria:

- Dashboard helper is read-only by default.
- HTML renders as a standalone local artifact.
- A broken fixture vault shows visible warnings.
- A valid example vault shows pass/skip states clearly.
- No Obsidian plugin or live REST dependency is introduced.

Suggested focused verification:

```powershell
node --test tests/test-dashboard.js
node scripts/wiki-dashboard.js --vault examples/nutrition-demo-vault --html .omx/artifacts/example-vault-health.html
node tests/index.js
```

Goal-ready objective:

```text
Implement Goal 11 from .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md: vault health HTML dashboard artifact over preflight, lint, DragonScale, tiling, canvas, and follow-up state, with read-only behavior and tests.
```

Recommended staffing:

- Implementation: `executor`.
- UI/readability review: `writer` or `designer` if the HTML becomes user-facing.

## Goal 12: Browser-Assisted Ingest Capture Bundles

Objective: define a safe bridge from Codex browser-assisted webpage inspection into deterministic ingest without making the browser a runtime dependency.

Why this is next:

- URL ingest exists, but dynamic/login-heavy pages may need Codex browser inspection.
- The helper should accept already-captured evidence rather than trying to automate arbitrary browsing.

Scope:

- Define a capture bundle schema:
  - source URL;
  - final URL;
  - retrieved timestamp;
  - rendered title;
  - canonical URL when available;
  - visible text or selected article text;
  - screenshot path when available;
  - capture method;
  - warnings such as login wall or partial extraction.
- Add helper support such as `wiki-ingest.js --capture <capture.json>`.
- Store capture bundle provenance under `.raw/articles/` or `.raw/data/` without overwriting existing raw records.
- Add docs to `skills/wiki-ingest/SKILL.md` explaining how a Codex browser session can produce the bundle.
- Keep deterministic tests fixture-based with local capture JSON.

Acceptance criteria:

- Capture ingest produces a raw provenance record and compiled source page.
- Screenshot references, if present, remain vault-relative or are copied into `_attachments/`.
- Missing browser data is represented as warnings, not invented content.
- Ordinary URL/file/image ingest continues to work.
- No required browser plugin, MCP server, or Obsidian runtime dependency is added.

Suggested focused verification:

```powershell
node --test tests/test-browser-capture-ingest.js
node --test tests/test-url-ingest.js
node tests/index.js
```

Goal-ready objective:

```text
Implement Goal 12 from .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md: browser-assisted ingest capture bundle schema and deterministic capture ingest path, with fixtures, tests, and wiki-ingest skill guidance, without making browser automation a required runtime dependency.
```

Recommended staffing:

- Implementation: `executor`.
- Optional browser workflow review: `vision` or `verifier` only if screenshot handling is included.

## Goal 13: Durable Follow-Up Backlog

Objective: make research follow-ups operational without adding a public inventory command or turning follow-ups into an unrelated project-management system.

Why this is next:

- Follow-ups currently live inside reports.
- `CONTEXT.md` defines durable follow-ups as report-captured next actions, but there is no aggregate maintenance view.

Scope:

- Add a read-only collector that scans `wiki/reports/`, `wiki/theses/`, and `wiki/questions/` for standard follow-up sections.
- Emit JSON and optional Markdown summary under `wiki/meta/followups.md` only when explicitly requested.
- Optionally integrate counts into Goal 11 dashboard.
- Add skill guidance for turning selected follow-ups into future `/goal` objectives.
- Do not add a public `/wiki inventory` or `/wiki tasks` command.

Acceptance criteria:

- Collector finds follow-ups in reports and preserves source page links.
- Collector distinguishes open, blocked, and completed if the page text includes status markers.
- It does not mutate source reports unless explicitly running a write mode.
- Dashboard can show follow-up counts when available.
- No public deferred command is introduced.

Suggested focused verification:

```powershell
node --test tests/test-followups.js
node tests/index.js
```

Goal-ready objective:

```text
Implement Goal 13 from .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md: durable follow-up backlog collector for reports, theses, and saved questions, with optional summary output, tests, and goal-handoff guidance, without adding a public inventory/tasks command.
```

Recommended staffing:

- Implementation: `executor`.
- Product boundary review: `critic` to ensure this does not become a hidden inventory command.

## Goal 14: Optional Domain Presets

Objective: absorb the useful `claude-obsidian` mode guidance into optional Codex init presets while keeping the default canonical vault shape stable.

Why this is next:

- The local reference has Website/Sitemap, GitHub/Repository, Business/Project, Personal/Second Brain, Research, and Book/Course modes.
- The Codex product currently has one canonical shape, which is good for baseline but less helpful for domain onboarding.

Scope:

- Add docs/reference material for presets under `skills/wiki/references/`.
- Start with two presets:
  - `research`;
  - `repo`.
- Decide whether presets are docs-only templates or an optional `wiki-init.js --preset <name>` flag.
- If implementing a flag, keep it inside `/wiki init`; do not add new public commands.
- Add golden snapshots for preset outputs if the helper writes files.
- Keep default init byte-stable when no preset is selected.

Acceptance criteria:

- Default `wiki-init.js` output remains unchanged.
- Preset docs explain when to use each preset and which folders/templates they add.
- If `--preset` is implemented, invalid presets fail clearly.
- Preset-generated vaults lint cleanly.
- Presets do not add `CLAUDE.md`, `GEMINI.md`, `.windsurf/`, or community plugin assumptions.

Suggested focused verification:

```powershell
node --test tests/test-init-snapshots.js
node --test tests/test-presets.js
node tests/index.js
```

Goal-ready objective:

```text
Implement Goal 14 from .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md: optional domain presets for research and repository wikis, preserving default init output and bounded /wiki init command semantics, with snapshots, tests, and docs.
```

Recommended staffing:

- Planning/design: `architect` if deciding docs-only versus `--preset`.
- Implementation: `executor`.
- Review: `verifier` for snapshot stability.

## Goal 15: Local Embedding Provider Adapter For Semantic Tiling

Objective: move semantic tiling beyond token-overlap MVP while preserving the local-only baseline and explicit skipped states.

Why this is next:

- `docs/spec.md:263` defines semantic tiling through `wiki-dragonscale.js tile`.
- `docs/spec.md:244` requires missing providers to skip cleanly and available results to produce review/error findings.

Scope:

- Add a provider adapter contract for local embeddings.
- Support one optional local provider path:
  - either loopback-only local embedding service; or
  - precomputed embeddings JSON file exported by a local model.
- Reject non-loopback remote endpoints.
- Preserve existing `local-token-overlap` provider for deterministic baseline tests.
- Add tests using a fixture provider or local test server.
- Update docs to explain setup, security boundaries, and skip states.

Acceptance criteria:

- No provider remains `skipped-no-provider`.
- Provider config without model remains `skipped-no-model`.
- Non-local endpoint is rejected.
- Fixture embedding provider can produce at least one review/error pair.
- Lint integration continues to distinguish skipped, review, and error.

Suggested focused verification:

```powershell
node --test tests/test-dragonscale-tiling.js
node --test tests/test-lint.js
node tests/index.js
```

Goal-ready objective:

```text
Implement Goal 15 from .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md: local embedding provider adapter for DragonScale semantic tiling, preserving local-only security boundaries, skip states, lint integration, and deterministic fixture tests.
```

Recommended staffing:

- Implementation: `executor`.
- Security review: `security-reviewer` if adding loopback provider config or command execution.

## Goal 16: Obsidian UX Polish Without Runtime Coupling

Objective: improve the human Obsidian browsing experience using vault-local files, curated examples, CSS, Bases, and canvas polish without installing community plugins.

Why this is next:

- `docs/spec.md:209` keeps canvas file-based.
- `docs/spec.md:220` requires vault-relative file-node paths.
- `docs/spec.md:222` requires preserving unknown canvas metadata.
- The remaining visual gap is polish and guidance, not required automation.

Scope:

- Improve `examples/nutrition-demo-vault/` with a slightly richer dashboard/canvas if it stays small.
- Add or refine CSS snippet references for wiki category navigation and callouts.
- Add Bases dashboard documentation for common vault health and research views.
- Add visual examples as small local assets only when they are useful and size-bounded.
- Do not vendor community plugin binaries.

Acceptance criteria:

- Example vault remains small and lints cleanly.
- CSS/Bases guidance is optional and vault-local.
- Canvas examples stay valid JSON and portable.
- README/install guide make clear that Obsidian plugins are optional.

Suggested focused verification:

```powershell
node --test tests/test-canvas.js
node --test tests/test-examples.js
node scripts/wiki-lint.js --vault examples/nutrition-demo-vault
node tests/index.js
```

Goal-ready objective:

```text
Implement Goal 16 from .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md: Obsidian UX polish through vault-local CSS, Bases, canvas, and example-vault improvements, without installing community plugins or adding runtime Obsidian automation.
```

Recommended staffing:

- Implementation: `executor`.
- UX/readability review: `designer` or `writer`.

## Goal 17: Codex Packaging, Discoverability, And Optional Automation Guidance

Objective: make the Codex-only product easier to install, discover, and run repeatedly without adding multi-runtime packaging or implicit hooks.

Why this is next:

- `.codex-plugin/plugin.json` exists, but local installation and repeat workflows can be clearer.
- Codex goals and automations are useful product-adjacent capabilities when explicitly user-enabled.

Scope:

- Add plugin smoke validation for `.codex-plugin/plugin.json`.
- Improve install guide around local symlink/plugin install paths.
- Add a short "using with Codex goals" guide with copy-ready goal objectives pointing at this plan.
- Add optional automation recipes for:
  - recurring vault lint reminder;
  - weekly follow-up review;
  - scheduled research planning prompt.
- Recipes must use explicit user opt-in and must not create automations during install/init.

Acceptance criteria:

- Plugin metadata validates against the repo's expected fields.
- Install guide remains Codex-only and does not mention multi-runtime packaging as an option.
- Automation docs are clearly optional and do not run by default.
- Goal objectives are copy-ready and point to tracked plan paths.

Suggested focused verification:

```powershell
node --test tests/test-plugin-metadata.js
node tests/index.js
```

Goal-ready objective:

```text
Implement Goal 17 from .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md: Codex plugin packaging polish, install/discoverability docs, optional goals and automation guidance, and plugin metadata smoke tests, without multi-runtime packaging or implicit hooks.
```

Recommended staffing:

- Implementation/docs: `writer` plus `executor` if adding tests.
- Review: `verifier` for install instructions and forbidden-surface scan.

## Recommended Execution Order

1. Goal 9: Live research orchestrator recipe.
2. Goal 10: Research quality evaluator.
3. Goal 11: Vault health HTML dashboard.
4. Goal 13: Durable follow-up backlog.
5. Goal 12: Browser-assisted ingest capture bundles.
6. Goal 15: Local embedding provider adapter.
7. Goal 14: Optional domain presets.
8. Goal 16: Obsidian UX polish.
9. Goal 17: Codex packaging and optional automation guidance.

Rationale:

- Goals 9-11 turn existing substrate into a better Codex workflow.
- Goal 13 feeds dashboard and future goal handoff.
- Goal 12 improves real-world ingest after the core research loop is clearer.
- Goal 15 deepens DragonScale after dashboard visibility exists.
- Goals 14 and 16 improve onboarding and UX after the core flow is stable.
- Goal 17 closes packaging/discoverability last so docs reflect the finished shape.

## Goal Runner Prompt Template

Use this template for each goal:

```text
Start a new goal from D:\Code\llm-wiki-codex using .omx/plans/2026-05-15-codex-native-gap-optimization-goal-plan.md.

Execute Goal <N>: <goal title>.

Follow the repo protocol:
- create branch codex/goal<N>-<short-name>;
- implement only the scoped files for that goal;
- run focused tests plus node tests/index.js, node --test tests, git diff --check, and the forbidden-surface scan;
- review the diff before committing;
- commit with Lore protocol;
- fast-forward merge to master only after verification passes.

Do not add multi-runtime packaging, public /autoresearch, public /save, public /canvas, /wiki scaffold, query --save/--no-save, Claude/Windsurf prompt mirrors, runtime hooks, or Obsidian plugin installation.
```

## Risks And Mitigations

| Risk | Mitigation |
| --- | --- |
| Live research orchestration becomes fake automation | Keep deterministic scripts limited to packet validation and parent merge; skills own judgment. |
| Quality evaluator overclaims truth | Call it report-quality/source-support evaluation, not fact checking. |
| Browser ingest becomes a hard dependency | Accept capture bundles as input; browser production remains optional and agentic. |
| Follow-up backlog recreates deferred inventory command | Keep it collector/helper-only and do not add a public command. |
| Presets destabilize init snapshots | Preserve default init output and test preset outputs separately. |
| Embedding provider leaks to remote endpoints | Reject non-loopback endpoints and keep no-provider skip as baseline. |
| UX polish vendors plugin binaries | Keep assets vault-local and docs-only; no community plugin installation. |
| Automation guidance recreates hooks | Make automations explicit opt-in, never install during init/setup. |

## Plan Acceptance Criteria

- Every real gap from the 2026-05-15 parity artifact maps to at least one goal:
  - live research experience: Goal 9;
  - research quality eval: Goal 10;
  - domain modes: Goal 14;
  - Obsidian visual/operation polish: Goal 16;
  - semantic tiling MVP: Goal 15;
  - follow-up backlog: Goal 13.
- Every Codex optimization direction maps to at least one goal:
  - research orchestrator: Goal 9;
  - goal-based execution: this plan and Goal 17;
  - health dashboard artifact: Goal 11;
  - browser-assisted ingest: Goal 12;
  - optional automations: Goal 17;
  - plugin packaging polish: Goal 17.
- The plan preserves the explicit non-goals in `ROADMAP.md:137`.
- The plan is usable as a `/goal` source without needing the local `claude-obsidian/` or `llm-wiki/` reference checkouts.

## Changelog

- 2026-05-15: Created goal-ready plan from current parity artifact, covering real remaining gaps and Codex-native optimization directions.
