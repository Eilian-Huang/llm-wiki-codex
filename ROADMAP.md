# LLM Wiki Codex Roadmap

This is the current high-level roadmap for `llm-wiki-codex`. It is the entry point for product direction and sequencing.

Detailed execution plans remain under `.omx/plans/`. The complete gap-closure plan is `.omx/plans/2026-05-12-complete-claude-obsidian-gap-roadmap.md`. `PLAN.md` is retained as historical implementation context, not as the active roadmap.

## Current State

The project is a Codex-only Obsidian wiki companion. The product keeps the `claude-obsidian` vault shape, adapts selected `llm-wiki` research and provenance behavior, and exposes the workflow through `/wiki`.

Current verified baseline:

- Codex plugin metadata and skill router under `.codex-plugin/` and `skills/wiki/`.
- Named vault registry via `~/.config/llm-wiki-codex/vaults.json`.
- `/wiki init`, `/wiki ingest`, `/wiki query`, `/wiki research`, `/wiki lint`, and `/wiki canvas` as the active command language.
- Vault-local init assets: `.raw/`, `.obsidian/`, `_templates/`, `_attachments/`, `wiki/`, starter canvases, dashboard files, and vault-local `AGENTS.md`.
- Deterministic Node helpers for registry, setup, init, ingest, query save, research plan/run-local/file-report, index, lint, canvas, and DragonScale.
- V2.1 source ingest parity: local text/Markdown ingest, HTTP(S) URL ingest with conservative readable extraction, image source records, source hash delta tracking, unchanged-source skips, force reprocessing, and DragonScale address preservation.
- V2.1 live research substrate: lane packet validation, parent-owned lane merge, blocked/skipped lane reporting, and boundary-first no-topic selection without auto-write.
- V2 DragonScale default: `.vault-meta/`, stable `c-NNNNNN` page addresses, address-map sync, fold helpers, boundary scoring, semantic tiling states, and DragonScale-aware lint.
- First-run setup helper: `node scripts/wiki-setup.js --wiki <name> --vault <path> --title "<title>"`.
- Local-source research substrate: lane planning, `run-local`, report filing, index/log/hot refresh, and lint-compatible closeout.

## Completed Baseline

### V1 Product Foundation

- Ship Codex plugin primary with `AGENTS.md` as a portable protocol fallback.
- Preserve the `claude-obsidian` vault structure without copying non-Codex packaging.
- Use `/wiki init`, not `/wiki scaffold`.
- Keep first-version command scope limited to init, ingest, query, research, lint, and canvas.
- Keep query write-back as answer-first save offer, not public `--save` or `--no-save` flags.
- Keep deterministic helpers zero-dependency and Node standard-library only.
- Verify through fixture structural tests rather than mock agent tests or live web research tests.

### V2 DragonScale Default

- Make DragonScale default-on for user-facing V2 init/setup paths.
- Keep DragonScale vault-local and Codex-only.
- Assign stable compiled-page addresses through a single-writer helper path.
- Sync `.raw/.manifest.json.address_map` for address-bearing compiled pages.
- Add fold and boundary helper commands through `scripts/wiki-dragonscale.js`.
- Treat semantic tiling dependency gaps as explicit skipped status, not baseline lint failure.

### V2 Setup And Local Research Substrate

- Add one-shot first-run setup for named vault registration plus init/index/lint/DragonScale status.
- Make saved query answers and research reports DragonScale address-safe.
- Add deterministic research lane planning for default and deep research modes.
- Add `run-local` for research over local source files already available to Codex.
- Keep live web discovery in the agentic layer; deterministic scripts do not pretend to perform live autonomous research.

## Roadmap

### V2.1: URL Ingest And Live Research

Goal: close the largest remaining command-contract and research-experience gaps.

Completed in Goal 1:

- Add URL ingest to `/wiki ingest <url|file>` while preserving existing local-file ingest behavior.
- Fetch URL sources with Node built-ins and store immutable raw web records with URL provenance.
- Add conservative best-effort readable extraction for article-like HTML without claiming full `defuddle` parity.
- Add local image source records under `.raw/images/` without faking OCR or vision output.
- Track source identity, kind, hash, produced pages, raw records, and timestamps in `.raw/.manifest.json`.
- Keep DragonScale address assignment and `.raw/.manifest.json.address_map` updates intact for URL, image, repeated, and forced ingests.

Completed in Goal 2:

- Add a Codex-native live multi-agent research protocol:
  - parent operation resolves vault, reads hot/index, generates the lane plan, and owns all shared writes;
  - lane agents gather source candidates and return structured lane packets only;
  - parent validates packets, ingests accepted sources, files reports, updates index/log/hot, assigns addresses, and runs lint.
- Add deterministic lane-packet validation and merge helpers so the research orchestration can be tested without live web.
- Surface failed, skipped, or low-confidence lanes as durable follow-ups in the final report.
- Add boundary-first no-topic research UX: when `/wiki research --wiki <name>` has no topic and DragonScale boundary candidates exist, offer candidates for user selection instead of auto-writing.

Remaining V2.1 work is closed; later research-output quality improvements continue under V2.2.

Detailed plan: `.omx/plans/2026-05-10-current-feature-gap-plan.md`.

Complete goal-ready gap plan: `.omx/plans/2026-05-12-complete-claude-obsidian-gap-roadmap.md`.

### V2.2: Semantic Memory And Stronger Research Outputs

Goal: make DragonScale and research outputs more useful without changing the public command surface.

Completed in Goal 3:

- Add semantic tiling MVP through a local-only provider path.
- Keep missing local embedding support as structured skipped status.
- Reject non-local embedding endpoints in the baseline helper.
- Cache tiling state under `.vault-meta/` and keep report paths confined to the vault.
- Integrate tiling results into lint as skipped, review, or error without making unavailable providers fail baseline checks.
- Harden boundary scoring by ignoring fenced-code wikilinks and exposing score reasons.

Completed in Goal 4:

- Add read-only query depth planning for quick, standard, and deep query passes while preserving save-offer semantics.
- Strengthen research reports with claim tables, evidence-for/evidence-against, confidence, caveats, rejected-source notes, and durable follow-ups.
- Support thesis-style research outputs under `wiki/theses/` as a research output mode.
- Keep thesis output inside `/wiki research`; do not add a public `/wiki thesis` command.

Remaining V2.2 work is closed; later polish continues under V2.3/V3.

### V2.3 / V3: Operation Polish And Examples

Goal: improve reliability and onboarding after the core research gaps are closed.

Completed in Goal 5:

- Extend file-based canvas helpers to support vault-relative image and PDF attachment nodes.
- Preserve unknown Obsidian canvas JSON fields when Codex updates supported nodes.
- Document optional Obsidian REST, MCP, CLI, and GUI integrations as user-managed workflow aids, not product runtime or init requirements.
- Keep canvas support filesystem-first and Codex-only.

Completed in Goal 6:

- Add `scripts/wiki-operation.js preflight` for read-only hot-cache, index freshness, initialization, DragonScale, and semantic tiling status checks.
- Add `scripts/wiki-operation.js closeout` for explicit index/log/hot/lint closeout after manual or multi-step writes.
- Keep the helper explicit; do not add Claude-style runtime hooks, auto-commit hooks, or global Obsidian automation.

Completed in Goal 7:

- Add `examples/nutrition-demo-vault/` as a small curated product-shaped vault.
- Keep example content separate from product runtime and init golden fixtures.
- Demonstrate article provenance, image provenance, compiled pages, query save, research report, thesis output, canvas, and DragonScale addresses in the example.
- Add a smoke test that lints the example vault.

Completed in Goal 8:

- Point active docs and skills at `ROADMAP.md` as the high-level roadmap.
- Add ADRs for image-source provenance, optional Obsidian integrations, and explicit operation lifecycle helper boundaries.
- Add explicit **Operation Preflight** and **Operation Closeout** vocabulary to `CONTEXT.md`.
- Add a tracked closeout record under `.omx/plans/`.

## Explicit Non-goals

Do not add these unless a future ADR explicitly supersedes the current product boundary:

- Multi-runtime packaging.
- `.claude-plugin/`.
- `.windsurf/`.
- Generated prompt mirrors.
- `CLAUDE.md` or `GEMINI.md`.
- Bash multi-agent setup scripts.
- Claude-style `commands/`, `agents/`, or `hooks/` folders as product-root runtime surfaces.
- Global Obsidian settings changes.
- Obsidian community plugin installation.
- Public `/wiki scaffold`.
- Public query `--save` or `--no-save`.
- Public `/autoresearch` command namespace.

## Verification Gates

Before merging roadmap-aligned implementation work, run the relevant focused tests plus the baseline checks:

```powershell
node tests/index.js
node --test tests
git -c safe.directory=D:/Code/llm-wiki-codex diff --check
rg -n "/wiki scaffold|--save|--no-save|\\.claude-plugin|\\.windsurf|CLAUDE.md|GEMINI.md|setup-multi-agent" README.md AGENTS.md docs skills .codex-plugin ROADMAP.md PLAN.md
```

Expected:

- Deterministic tests pass.
- `diff --check` is clean.
- Active docs and skills do not reintroduce rejected command or packaging surfaces.
- Any live-research implementation keeps deterministic scripts honest about local-only versus agentic behavior.
