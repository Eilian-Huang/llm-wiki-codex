# LLM Wiki Codex

Codex-native, Codex-only Obsidian wiki companion based on Karpathy's LLM Wiki pattern, using the claude-obsidian vault shape and llm-wiki-style research/provenance ideas.

Use [ROADMAP.md](ROADMAP.md) as the high-level product roadmap. `.omx/plans/` contains detailed execution and historical plans.

The wiki is the durable artifact. Chat is the control surface.

## Install

See [docs/install-guide.md](docs/install-guide.md) for local Codex setup, one-shot first-run vault setup, named vault registry details, and direct helper usage.

For explicit opt-in maintenance workflows, see [docs/codex-goals-and-automations.md](docs/codex-goals-and-automations.md). Those recipes are not install steps and do not run by default.

## Registry

Named vaults resolve from:

```text
~/.config/llm-wiki-codex/vaults.json
```

Example:

```json
{
  "default": "nutrition",
  "vaults": {
    "nutrition": "D:/Wikis/nutrition",
    "work": "D:/Wikis/work"
  }
}
```

Validate or resolve:

```powershell
node scripts/wiki-registry.js validate --registry C:\Users\you\.config\llm-wiki-codex\vaults.json
node scripts/wiki-registry.js resolve --wiki nutrition --registry C:\Users\you\.config\llm-wiki-codex\vaults.json
```

First-run helper:

```powershell
node scripts/wiki-setup.js --wiki nutrition --vault D:\Wikis\nutrition --title "Nutrition Wiki"
```

That command creates or updates the named-vault registry, preserves existing entries, initializes the target vault, refreshes indexes, and runs lint in one flow.

## Commands

```text
/wiki
/wiki init --wiki <name>
/wiki research "<topic|question>" --wiki <name> [--deep] [--plan] [--sources N]
/wiki query "<question>" --wiki <name>
/wiki ingest <url|file> --wiki <name>
/wiki lint --wiki <name>
/wiki canvas --wiki <name>
```

Codex plugins do not need to register shell-level slash commands. Treat these as the product command language routed by `skills/wiki/SKILL.md`.

Operation-specific skills provide the active workflow layer:

```text
skills/wiki-ingest
skills/wiki-query
skills/wiki-research
skills/wiki-lint
skills/wiki-canvas
```

## DragonScale V2

DragonScale is default-on in V2 vaults, but remains vault-local and Codex-only. `node scripts/wiki-init.js --vault <vault> --title "<title>"` provisions `.vault-meta/` by default. Use the helper to inspect or maintain V2 state:

```powershell
node scripts/wiki-dragonscale.js --vault <vault> status
node scripts/wiki-dragonscale.js --vault <vault> init
node scripts/wiki-dragonscale.js --vault <vault> address --peek
node scripts/wiki-dragonscale.js --vault <vault> boundary --json --top 5
node scripts/wiki-dragonscale.js --vault <vault> tile --peek --json
```

Use `--no-dragonscale` only when you intentionally need the old V1-style init behavior for compatibility tests or migration work.

Semantic tiling is local-only in the baseline path. Without an explicit local provider config, `tile --peek` returns `skipped-no-provider` and lint treats that as a dependency gate, not a broken vault. A deterministic local token-overlap provider can be configured for fixture or local review runs:

```json
{
  "type": "local-token-overlap",
  "model": "token-overlap-v1",
  "review_threshold": 0.35,
  "error_threshold": 0.75
}
```

```powershell
node scripts/wiki-dragonscale.js --vault <vault> tile --provider <provider.json> --report wiki/meta/tiling-report.md --json
```

Tiling caches results under `.vault-meta/tiling-cache.json`, writes reports only inside `wiki/meta/`, and surfaces review/error pairs through lint.

## Vault Structure

```text
<vault>/
  .raw/
    articles/
    images/
    papers/
    repos/
    notes/
    data/
    .manifest.json
  .obsidian/
  _attachments/
  _templates/
  wiki/
    index.md
    hot.md
    log.md
    overview.md
    sources/
    entities/
    concepts/
    comparisons/
    questions/
    domains/
    theses/
    reports/
    meta/
    canvases/
```

Initialize a vault directly:

```powershell
node scripts/wiki-setup.js --wiki nutrition --vault D:\Wikis\nutrition --title "Nutrition Wiki"
node scripts/wiki-init.js --vault D:\Wikis\nutrition --title "Nutrition Wiki"
node scripts/wiki-index.js --vault D:\Wikis\nutrition
node scripts/wiki-lint.js --vault D:\Wikis\nutrition
```

Use `wiki-setup.js` for first-run onboarding or when you want to register/update a named vault and initialize it together. Use `wiki-init.js` directly when the registry entry already exists or when you are working on a vault path outside the named-vault flow.

The init script creates vault-local Obsidian assets only: starter canvases, graph/app/appearance/core plugin JSON, CSS snippets, templates, dashboard files, `wiki/getting-started.md`, and a vault-local `AGENTS.md`. It does not install Obsidian community plugins or change global Obsidian settings.

Obsidian community plugins are optional. Bases, CSS snippets, and canvases are vault-local browsing aids; Codex workflows operate on files and do not require live Obsidian automation.

## Example Vault

`examples/nutrition-demo-vault/` is a small curated vault for orientation and regression smoke tests. It demonstrates `.raw/articles/`, `.raw/images/`, compiled source and concept pages, a saved question, a research report, an optional thesis output, a canvas, and DragonScale addresses. It is not required by runtime scripts.

## Workflow Helpers

Agentic synthesis remains in the skills. These zero-dependency scripts make the write-through postconditions deterministic and testable:

```powershell
node scripts/wiki-ingest.js --vault D:\Wikis\nutrition --source D:\Downloads\source.md --title "Source Title"
node scripts/wiki-ingest.js --vault D:\Wikis\nutrition --source "https://example.com/article" --title "Article Title"
node scripts/wiki-ingest.js --vault D:\Wikis\nutrition --source D:\Downloads\diagram.png --title "Diagram" --extracted-text "Vision/OCR notes from the agentic layer."
node scripts/wiki-query.js --vault D:\Wikis\nutrition plan --question "What do we know about creatine?" --mode deep --json
node scripts/wiki-query.js --vault D:\Wikis\nutrition save --title "Creatine Answer" --question "What is creatine?" --answer "..." --source "wiki/sources/source-title.md"
node scripts/wiki-operation.js --vault D:\Wikis\nutrition preflight
node scripts/wiki-operation.js --vault D:\Wikis\nutrition closeout --message "Filed creatine research notes."
node scripts/wiki-research.js --vault D:\Wikis\nutrition plan --topic "Creatine" --deep --sources 8 --json
node scripts/wiki-research.js --vault D:\Wikis\nutrition plan --json
node scripts/wiki-research.js validate-lane-packet --packet D:\Downloads\academic-lane.json --json
node scripts/wiki-research.js --vault D:\Wikis\nutrition merge-lanes --topic "Creatine" --packet D:\Downloads\academic-lane.json --packet D:\Downloads\contrarian-lane.json --thesis --json
node scripts/wiki-research.js --vault D:\Wikis\nutrition run-local --topic "Creatine" --source D:\Downloads\source-a.md --source D:\Downloads\source-b.md --deep --thesis
node scripts/wiki-research.js --vault D:\Wikis\nutrition file-report --topic "Creatine" --summary "..." --source "wiki/sources/source-title.md" --thesis
node scripts/wiki-dragonscale.js --vault D:\Wikis\nutrition tile --peek --json
```

`wiki-ingest.js` accepts local text/Markdown files, HTTP(S) URLs, and local image files. URL ingest uses Node built-ins plus conservative readable extraction, image ingest records auditable image provenance without faking OCR/vision text, repeated unchanged sources report `unchanged`, and `--force` reprocesses a source while preserving stable DragonScale addresses.

`wiki-query.js plan` is read-only and preserves save-offer semantics. `run-local` is a deterministic local-source substrate for research write-through. `validate-lane-packet` and `merge-lanes` make the parent side of multi-agent research testable: lane agents return packets, while the parent validates them, ingests accepted sources, files the report, and owns shared vault writes. Research reports include claims, evidence, caveats, confidence, rejected-source notes, and follow-ups; `--thesis` writes an optional linked `wiki/theses/` page without adding a new public command. Live web discovery remains part of the agentic `/wiki research` workflow.

For live multi-agent research runs, use `skills/wiki-research/references/live-orchestration.md` as the parent recipe. It contains copy-ready prompts for the default and deep research lanes, keeps lane agents read-only against the vault, and routes all accepted source ingest plus closeout through the parent operation.

`wiki-operation.js preflight` is a read-only operation prelude that reports hot cache, index freshness, initialization checks, DragonScale status, and semantic tiling state. `closeout` is an explicit shared closeout helper for manual or multi-step writes: it refreshes indexes, optionally appends one log entry, refreshes bounded hot cache, runs lint, and does not reserve DragonScale addresses or mutate `.raw/` records. It is not a runtime hook or auto-commit hook.

Canvas helpers:

```powershell
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition create --name research
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition status --canvas research
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition add-text --canvas research --text "## Open Questions"
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition zone --canvas research --label Studies --color 5
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition add-file --canvas research --file wiki/reports/research-creatine.md
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition add-file --canvas research --file _attachments/chart.png
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition add-file --canvas research --file _attachments/paper.pdf
```

Canvas helpers are filesystem-only. File nodes use vault-relative paths, reject targets outside the vault, preserve unknown `.canvas` JSON fields, and size image/PDF attachments for easier Obsidian review. Optional Obsidian REST, MCP, CLI, or GUI integrations can be documented separately for personal workflows, but they are not required by the product runtime or `wiki init`.

## Verification

Run all deterministic tests:

```powershell
node --test tests
```

If a constrained Windows sandbox blocks Node test worker spawning with `spawn EPERM`, run the same test set through the same-process aggregator:

```powershell
node tests/index.js
```

Manual smoke:

```powershell
$tmp = Join-Path $env:TEMP "llm-wiki-codex-smoke"
if (Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force }
node scripts/wiki-init.js --vault $tmp --title "Smoke Wiki"
$source = Join-Path $tmp "sample.md"
Set-Content -LiteralPath $source -Value "# Sample`n`nCreatine supports repeat high-intensity exercise."
node scripts/wiki-ingest.js --vault $tmp --source $source --title "Sample Source"
node scripts/wiki-query.js --vault $tmp save --title "Creatine Answer" --question "What is creatine?" --answer "Creatine is represented by the sample source." --source "wiki/sources/sample-source.md"
node scripts/wiki-research.js --vault $tmp file-report --topic "Creatine" --summary "Starter research report." --source "wiki/sources/sample-source.md"
node scripts/wiki-canvas.js --vault $tmp create --name research
node scripts/wiki-canvas.js --vault $tmp add-file --canvas research --file "wiki/reports/research-creatine.md"
node scripts/wiki-lint.js --vault $tmp
```
