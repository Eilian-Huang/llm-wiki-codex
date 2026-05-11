# Complete Claude-Obsidian Gap Roadmap

> Goal-ready execution plan. This is the complete implementation roadmap for closing all useful `claude-obsidian` gaps in `llm-wiki-codex`, excluding the surfaces that are explicitly rejected for this Codex-only product.

## Current Baseline

Current product state:

- Codex-only plugin surface: `.codex-plugin/`, `skills/`, `scripts/`, `tests/`, `docs/`, `README.md`, `AGENTS.md`, `CONTEXT.md`, and `ROADMAP.md`.
- Current public command language: `/wiki`, `/wiki init`, `/wiki ingest`, `/wiki query`, `/wiki research`, `/wiki lint`, `/wiki canvas`.
- V2 DragonScale is default-on for user setup and vault-local.
- Deterministic scripts cover setup, registry, init, file ingest, query save, research plan/run-local/file-report, index, lint, canvas, and DragonScale address/fold/boundary helpers.
- Verified baseline before this roadmap: `node tests/index.js` and `node --test tests` both pass 43/43.

## Explicitly Excluded From All Goals

Do not implement these as part of gap closure:

- `.claude-plugin/`, `.windsurf/`, `CLAUDE.md`, `GEMINI.md`, generated prompt mirrors, or multi-runtime packaging.
- Bash setup as a product path, including `bin/setup-multi-agent.sh` style installers.
- Product-root `commands/`, `agents/`, or `hooks/` folders copied from `claude-obsidian`.
- Global Obsidian settings mutation, community plugin installation, Local REST API automation, MCP setup automation, or GUI automation.
- Public `/autoresearch`, `/canvas`, `/save`, `/wiki scaffold`, or public query `--save` / `--no-save`.
- LLM/mock-agent content tests that pretend to verify live web research.
- Full fact-checking audit as part of lint.

Allowed mapping rule:

- Reference commands, agents, hooks, and bin scripts may be mapped into Codex skills, Node helpers, docs, and explicit operation closeout behavior.
- Obsidian REST/MCP/plugin setup may be documented only as optional external context if needed; it must not become an implementation dependency.

## Goal 1: V2.1 Source Ingest Parity

**Objective:** Close all useful `claude-obsidian` ingest gaps: URL ingest, readable cleanup, image/vision source path, and delta tracking.

**Reference gaps covered:**

- `defuddle` web cleaning skill.
- URL ingestion into `.raw/articles/`.
- Image/vision ingestion into `.raw/images/`.
- Delta tracking manifest with hash, timestamps, produced pages, and skip-if-unchanged behavior.

**Implementation scope:**

- Extend `scripts/wiki-ingest.js` so `--source` accepts:
  - local text/markdown files,
  - `http(s)` URLs,
  - local image files with supported extensions.
- Add zero-dependency URL fetch using Node built-ins.
- Add conservative readable extraction for article-like HTML:
  - strip scripts/styles/nav-like boilerplate best-effort,
  - keep raw fetched content or cleanup status for audit,
  - do not claim exact `defuddle-cli` parity.
- Add an image ingest route:
  - deterministic helper records image metadata and copies or references the source under `.raw/images/`;
  - agentic skill performs OCR/vision description when available and passes the generated text back into the normal ingest pipeline;
  - helper must not fake vision extraction when no vision step was performed.
- Upgrade `.raw/.manifest.json` entries to include stable fields:
  - source identity,
  - source kind,
  - source hash,
  - ingested timestamp,
  - compiled pages produced,
  - raw record path,
  - DragonScale address mapping when applicable.
- Add `--force` only for re-ingesting unchanged sources. Do not use `--save` or `--no-save`.
- Preserve local-file ingest behavior and address-map sync.

**Primary files:**

- `scripts/wiki-ingest.js`
- `scripts/lib/readable.js` if readability logic needs its own module
- `skills/wiki-ingest/SKILL.md`
- `skills/wiki/references/vault-structure.md`
- `skills/wiki/references/frontmatter.md`
- `README.md`
- `docs/spec.md`
- `docs/install-guide.md`
- `tests/test-url-ingest.js`
- `tests/test-image-ingest.js`
- `tests/test-workflows.js`
- `tests/index.js`

**Acceptance criteria:**

- A local test HTTP server fixture can be ingested as a URL without live internet.
- URL raw records include URL, retrieval time, content type when available, cleanup status, and provenance frontmatter.
- Image ingest creates an auditable raw image/source record and never claims vision-derived text unless supplied by the agentic layer.
- Re-running ingest on an unchanged source skips or reports unchanged without duplicating compiled pages.
- `--force` reprocesses an unchanged source and preserves stable DragonScale addresses.
- Manifest remains backward-compatible with existing `sources` array and `address_map`.
- Lint remains clean after URL, image, repeated, and forced ingests in DragonScale-enabled vaults.

**Verification:**

```powershell
node --test tests/test-url-ingest.js
node --test tests/test-image-ingest.js
node --test tests/test-workflows.js
node tests/index.js
node --test tests
```

## Goal 2: V2.1 Live Multi-Agent Research Parity

**Objective:** Close the main `autoresearch` experience gap without adding a public `/autoresearch` command.

**Reference gaps covered:**

- Autonomous web research loop.
- Multi-agent/lane research.
- Boundary-first no-topic topic selection.
- Source candidate tracking and durable follow-ups.

**Implementation scope:**

- Keep `scripts/wiki-research.js run-local` local-only and honest.
- Add deterministic lane-packet validation and merge support:
  - `validate-lane-packet --packet <file>`
  - `merge-lanes --topic <topic> --packet <file> [--packet <file> ...]`
- Define lane packet schema with:
  - lane name,
  - query/search angle,
  - source candidates,
  - accepted local source paths or URLs,
  - rejected sources with reasons,
  - extracted claims,
  - confidence,
  - lane status: `complete`, `partial`, `blocked`, or `skipped`.
- Update `skills/wiki-research/SKILL.md` so live research parent operation:
  - resolves vault and reads hot/index first,
  - generates lane plan,
  - dispatches Codex subagents per lane only when useful,
  - forbids lane agents from mutating `.raw/`, `.vault-meta/`, `wiki/index.md`, `wiki/log.md`, or `wiki/hot.md`,
  - validates packets,
  - ingests accepted sources through the parent,
  - files reports/theses,
  - updates index/log/hot,
  - runs lint.
- Extend no-topic `/wiki research --wiki <name>`:
  - if DragonScale boundary candidates exist, present candidates and require user selection or explicit topic;
  - if no boundary candidates exist, ask for a topic;
  - never auto-write from boundary suggestions without selection.
- Preserve default five lanes and `--deep` eight lanes.

**Primary files:**

- `scripts/wiki-research.js`
- `skills/wiki-research/SKILL.md`
- `skills/wiki/references/research.md`
- `skills/wiki/references/dragonscale.md`
- `tests/test-research-lanes.js`
- `tests/test-research-orchestrator.js`
- `tests/index.js`
- `README.md`
- `docs/spec.md`
- `docs/install-guide.md`

**Acceptance criteria:**

- Lane packet fixtures validate deterministically.
- Merge helper accepts multiple lane packets, reports rejected/skipped lane material, ingests accepted local/URL sources through existing ingest helpers, and files one lint-clean report.
- Parent/agent write boundaries are explicit in skill docs.
- No public `/autoresearch` command appears in active product docs.
- Missing live web capability is represented as an agentic blocker, not as deterministic script success.
- Boundary-first candidate flow is available only as topic selection, not automatic agenda execution.

**Verification:**

```powershell
node --test tests/test-research-lanes.js
node --test tests/test-research-orchestrator.js
node tests/index.js
node --test tests
```

## Goal 3: V2.2 DragonScale Full Mechanism Parity

**Objective:** Bring DragonScale behavior to parity with the useful reference mechanisms: fold UX, semantic tiling, and boundary hardening.

**Reference gaps covered:**

- `wiki-fold` standalone skill behavior.
- Semantic tiling helper with local embeddings, cache, threshold bands, report path confinement, and readiness states.
- Boundary scorer hardening around code-block guards, recency weighting, and no-topic research candidate support.

**Implementation scope:**

- Do not add a top-level `wiki-fold` skill or `/fold` command.
- Expose fold as Codex-native DragonScale behavior through `/wiki` routing docs and `scripts/wiki-dragonscale.js`.
- Add semantic tiling helper surface:
  - `node scripts/wiki-dragonscale.js --vault <vault> tile --peek`
  - `node scripts/wiki-dragonscale.js --vault <vault> tile --report wiki/meta/<file>.md`
  - optional `--rebuild-cache`
  - optional explicit local-provider config
- Default semantic provider must be local-only.
- Reject report paths escaping the vault.
- Cache tiling data under `.vault-meta/tiling-cache.json`.
- Use `.vault-meta/tiling-thresholds.json` bands.
- Return distinct statuses:
  - `available`,
  - `skipped-no-provider`,
  - `skipped-no-model`,
  - `review`,
  - `error`.
- Integrate tiling into lint:
  - missing provider is skipped,
  - review pairs are review findings,
  - error-threshold pairs are lint findings.
- Harden boundary scoring:
  - ignore wikilinks in fenced code blocks,
  - preserve current read-only behavior,
  - expose scores/reasons usable by Goal 2 no-topic topic selection.

**Primary files:**

- `scripts/lib/dragonscale.js`
- `scripts/wiki-dragonscale.js`
- `scripts/wiki-lint.js`
- `skills/wiki/SKILL.md`
- `skills/wiki/references/dragonscale.md`
- `tests/test-dragonscale.js`
- `tests/test-dragonscale-tiling.js`
- `tests/test-lint.js`
- `tests/index.js`
- `docs/spec.md`
- `docs/install-guide.md`

**Acceptance criteria:**

- Fold behavior remains extractive, flat, duplicate-safe, and address-safe where relevant.
- Semantic tiling with no provider reports skipped and does not fail baseline lint.
- Semantic tiling with a deterministic test stub reports at least one review/error pair.
- Tiling report writes are vault-confined.
- Boundary scoring ignores code-block links and stays read-only.
- No Python, Bash, flock, or npm dependency is introduced for the baseline path.

**Verification:**

```powershell
node --test tests/test-dragonscale.js
node --test tests/test-dragonscale-tiling.js
node --test tests/test-lint.js
node tests/index.js
node --test tests
```

## Goal 4: V2.2 Query And Research Output Quality

**Objective:** Close query-depth and richer research-output gaps while keeping save-offer semantics and the bounded command set.

**Reference gaps covered:**

- Multi-depth wiki-query modes.
- Richer research reports with claims, caveats, evidence, verdicts, and follow-ups.
- Thesis-style outputs under `wiki/theses/` without adding `/wiki thesis`.

**Implementation scope:**

- Add query mode guidance to `skills/wiki-query/SKILL.md`:
  - `quick`: hot cache and index-first answer for simple fact lookup,
  - `standard`: current behavior,
  - `deep`: cross-reference traversal and optional suggestion to run research when evidence is insufficient.
- Prefer natural-language mode detection or internal skill mode selection. If a public flag is added later, use `/wiki query ... --mode quick|standard|deep`; do not add save/no-save flags.
- Keep query write-back as answer-first save offer.
- Extend saved question pages and research reports with:
  - claim table,
  - evidence for/against,
  - caveats,
  - confidence,
  - rejected/low-quality source notes,
  - durable follow-ups.
- Add optional thesis output under `wiki/theses/` as part of `/wiki research`, not as a new command.
- Ensure report and thesis pages are DragonScale address-safe and manifest-synced.

**Primary files:**

- `skills/wiki-query/SKILL.md`
- `skills/wiki/references/query.md`
- `skills/wiki-research/SKILL.md`
- `skills/wiki/references/research.md`
- `skills/wiki/references/frontmatter.md`
- `scripts/wiki-query.js`
- `scripts/wiki-research.js`
- `scripts/wiki-lint.js`
- `tests/test-query-modes.js`
- `tests/test-research-orchestrator.js`
- `tests/test-lint.js`
- `tests/index.js`
- `docs/spec.md`

**Acceptance criteria:**

- Query modes are documented and testable at the helper/contract level.
- Query does not silently write answers.
- Saved question pages remain lint-clean.
- Research reports include source counts, rejected sources, claims, caveats, and follow-ups.
- Thesis pages can be produced by research mode and are lint-clean.
- No public `/wiki thesis` command is added.

**Verification:**

```powershell
node --test tests/test-query-modes.js
node --test tests/test-research-orchestrator.js
node --test tests/test-lint.js
node tests/index.js
node --test tests
```

## Goal 5: V2.3 Canvas And Obsidian UX Documentation Parity

**Objective:** Close useful file-based canvas and Obsidian authoring documentation gaps without depending on Obsidian runtime automation.

**Reference gaps covered:**

- Canvas JSON 1.0 completeness references.
- Image/PDF/file nodes and attachment-oriented canvas usage.
- Obsidian Markdown callouts, embeds, and Bases guidance.
- Reference docs such as `plugins.md`, `mcp-setup.md`, `rest-api.md`, `modes.md`, and `git-setup.md` that should be either mapped or explicitly excluded.

**Implementation scope:**

- Extend canvas helper and docs only where useful for file-based operation:
  - support image/PDF attachment file nodes if the referenced vault-relative file exists,
  - preserve unknown canvas JSON fields,
  - keep node paths vault-relative,
  - avoid GUI or REST automation.
- Add or update docs-only references:
  - Obsidian Markdown callouts/embeds,
  - Bases dashboard behavior,
  - optional Obsidian usage notes,
  - optional REST/MCP/CLI references as non-required external usage notes.
- If adding REST/MCP/CLI docs, label them optional and explicitly outside the Codex product runtime.
- Do not install Obsidian plugins.
- Do not add Local REST API or MCP as setup requirements.
- Do not create product-root plugin bundles or attribution obligations tied to redistributed binaries.

**Primary files:**

- `scripts/wiki-canvas.js`
- `skills/wiki-canvas/SKILL.md`
- `skills/wiki/references/canvas.md`
- `skills/obsidian-markdown/SKILL.md`
- `skills/obsidian-bases/SKILL.md`
- optional `skills/wiki/references/obsidian-optional-integrations.md`
- `tests/test-canvas.js`
- `tests/index.js`
- `README.md`
- `docs/install-guide.md`

**Acceptance criteria:**

- Canvas remains file-based and JSON-valid.
- Image/PDF/media nodes use vault-relative paths and existing files only.
- Optional Obsidian integration docs cannot be mistaken for product setup requirements.
- Active setup docs still state no community plugin install and no global Obsidian mutation.

**Verification:**

```powershell
node --test tests/test-canvas.js
node tests/index.js
node --test tests
```

## Goal 6: V2.3 Operation Lifecycle Helper

**Objective:** Replace the useful parts of `claude-obsidian` hooks with explicit Codex-local helpers, without copying hook folders or auto-commit behavior.

**Reference gaps covered:**

- SessionStart hot-cache restoration.
- PostCompact hot-cache re-injection concept.
- PostToolUse closeout discipline.
- Stop hook closeout reminders.

**Implementation scope:**

- Add explicit helper:
  - `node scripts/wiki-operation.js --vault <vault> preflight`
  - `node scripts/wiki-operation.js --vault <vault> closeout --message "<summary>"`
- `preflight` is read-only and emits:
  - hot cache summary,
  - index freshness,
  - DragonScale status,
  - semantic tiling skipped/available state,
  - initialized-vault checks.
- `closeout` may:
  - refresh indexes,
  - append a log entry only when provided a message,
  - refresh hot cache from bounded recent state,
  - run lint,
  - emit JSON summary.
- Do not add auto-commit, git staging, runtime hooks, or global session hooks.
- Update operation skills to call or mention this helper where it reduces missed closeout steps.

**Primary files:**

- `scripts/wiki-operation.js`
- `skills/wiki/SKILL.md`
- operation skills under `skills/wiki-*`
- `tests/test-operation.js`
- `tests/index.js`
- `README.md`
- `docs/spec.md`

**Acceptance criteria:**

- `preflight` is read-only.
- `closeout` does not reserve DragonScale addresses or mutate `.raw/` source records.
- Existing operation helpers continue to own their specific write postconditions.
- Tests prove preflight/closeout behavior on initialized, partially initialized, and DragonScale-enabled vaults.

**Verification:**

```powershell
node --test tests/test-operation.js
node tests/index.js
node --test tests
```

## Goal 7: V3 Example Vault And Reference Removal Readiness

**Objective:** Preserve useful onboarding value after local `claude-obsidian/` and `llm-wiki/` reference checkouts are removed.

**Reference gaps covered:**

- Product-root reference `wiki/` currently works as examples, release notes, and visual docs.
- Example canvases and generated visual assets are useful for orientation but should not become runtime dependencies.

**Implementation scope:**

- Add a small curated example vault under `examples/`.
- Keep it small and product-shaped:
  - one raw article,
  - one raw image or attachment record if Goal 1 image ingest ships,
  - one compiled source,
  - one concept,
  - one saved question,
  - one research report,
  - one optional thesis,
  - one canvas,
  - DragonScale metadata and addresses.
- Add a smoke test that lints the example vault.
- Update README and install guide to point users to the example.
- Keep reference release/session wiki content out of product root.

**Primary files:**

- `examples/<demo-vault>/`
- `tests/test-examples.js`
- `tests/index.js`
- `README.md`
- `docs/install-guide.md`

**Acceptance criteria:**

- Example vault lints cleanly.
- Example demonstrates the canonical Codex product shape.
- Example is not required by runtime scripts or tests except its own smoke test.
- Removing ignored `claude-obsidian/` and `llm-wiki/` checkouts does not remove any roadmap-critical instruction.

**Verification:**

```powershell
node --test tests/test-examples.js
node scripts/wiki-lint.js --vault examples/<demo-vault>
node tests/index.js
node --test tests
```

## Goal 8: Docs, ADR, And Contract Closure

**Objective:** Keep the product language and active docs consistent after the implementation waves.

**Implementation scope:**

- Update `ROADMAP.md` as each goal completes.
- Add ADRs only for decisions that change existing product boundaries:
  - public query `--mode` flag, if introduced,
  - optional embedding provider policy,
  - image ingest provenance policy,
  - optional Obsidian integration docs policy.
- Keep `CONTEXT.md` vocabulary current:
  - URL Ingest,
  - Readable Extraction,
  - Image Source Record,
  - Lane Packet,
  - Query Depth,
  - Semantic Tiling Provider,
  - Operation Preflight,
  - Operation Closeout.
- Keep `AGENTS.md`, skills, and README aligned.
- Keep old `.omx/plans/` as detailed historical/execution references.

**Acceptance criteria:**

- Active docs point to `ROADMAP.md` as high-level direction.
- No active docs reintroduce excluded command or packaging surfaces.
- Each completed goal has an updated verification record in its plan or closeout artifact.

**Verification:**

```powershell
node tests/index.js
node --test tests
git -c safe.directory=D:/Code/llm-wiki-codex diff --check
rg -n "/wiki scaffold|--save|--no-save|\\.claude-plugin|\\.windsurf|CLAUDE.md|GEMINI.md|setup-multi-agent|/autoresearch|/canvas|/save" README.md AGENTS.md docs skills .codex-plugin ROADMAP.md PLAN.md
```

Expected scan result:

- No active product-surface regressions.
- Mentions are allowed only in explicit non-goals, ADR history, or rejected-alternative context.

## Recommended Goal Execution Order

1. Goal 1: Source ingest parity.
2. Goal 2: Live multi-agent research parity.
3. Goal 3: DragonScale full mechanism parity.
4. Goal 4: Query and research output quality.
5. Goal 5: Canvas and Obsidian UX documentation parity.
6. Goal 6: Operation lifecycle helper.
7. Goal 7: Example vault and reference removal readiness.
8. Goal 8: Docs, ADR, and contract closure.

## Suggested `/goal` Objectives

Use these as goal objectives when you want implementation in separate sessions:

1. `Implement Goal 1 from .omx/plans/2026-05-12-complete-claude-obsidian-gap-roadmap.md: V2.1 source ingest parity, including URL ingest, readable extraction, image source records, delta manifest tracking, tests, and docs.`
2. `Implement Goal 2 from .omx/plans/2026-05-12-complete-claude-obsidian-gap-roadmap.md: live multi-agent research parity through lane packets, parent merge, boundary-first no-topic selection, tests, and docs.`
3. `Implement Goal 3 from .omx/plans/2026-05-12-complete-claude-obsidian-gap-roadmap.md: DragonScale fold UX, semantic tiling MVP, boundary scoring hardening, tests, and docs.`
4. `Implement Goal 4 from .omx/plans/2026-05-12-complete-claude-obsidian-gap-roadmap.md: query depth behavior and richer research/thesis outputs without adding forbidden command surfaces.`
5. `Implement Goal 5 from .omx/plans/2026-05-12-complete-claude-obsidian-gap-roadmap.md: file-based canvas/media support and optional Obsidian UX documentation parity without runtime automation.`
6. `Implement Goal 6 from .omx/plans/2026-05-12-complete-claude-obsidian-gap-roadmap.md: explicit wiki operation preflight and closeout helper, tests, and skill integration.`
7. `Implement Goal 7 from .omx/plans/2026-05-12-complete-claude-obsidian-gap-roadmap.md: curated example vault and reference-removal readiness.`
8. `Implement Goal 8 from .omx/plans/2026-05-12-complete-claude-obsidian-gap-roadmap.md: docs, ADR, vocabulary, roadmap, and contract closure.`

## Required Pre-merge Verification For Any Goal

Always run:

```powershell
node tests/index.js
node --test tests
git -c safe.directory=D:/Code/llm-wiki-codex diff --check
```

Also run each goal's focused test commands and the forbidden-surface scan from Goal 8 before committing.
