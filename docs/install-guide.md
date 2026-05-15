# LLM Wiki Codex Install Guide

This guide installs the Codex-side wiki companion and initializes one or more Obsidian vaults.

## Prerequisites

| Tool | Purpose |
| --- | --- |
| Codex with local skills/plugin support | Runs the wiki workflows |
| Node.js | Runs deterministic helper scripts and tests |
| Obsidian | Opens the generated vault |

No npm package install is required for the first-version helper scripts.

## 1. Install The Codex Skills

For a local checkout on Windows, link this repo's `skills/` directory into Codex:

```powershell
cd D:\Code\llm-wiki-codex
New-Item -ItemType SymbolicLink -Path "$env:USERPROFILE\.codex\skills\llm-wiki-codex" -Target (Join-Path (Get-Location) "skills")
```

The repo also includes `.codex-plugin/plugin.json` for Codex packaging metadata. The symlink is the local development path. Do not add multi-runtime packaging or runtime mirrors.

Optional repeat-workflow prompts live in [codex-goals-and-automations.md](codex-goals-and-automations.md). They are explicit user opt-in recipes, not install steps, and they do not run by default.

## 2. First-Run Setup

The fastest setup path is the one-shot helper:

```powershell
node scripts/wiki-setup.js --wiki nutrition --vault D:\Wikis\nutrition --title "Nutrition Wiki"
```

This command:

- creates or updates `~/.config/llm-wiki-codex/vaults.json`
- preserves existing registry entries
- sets the new wiki as default when the registry is new
- initializes the target vault
- refreshes indexes
- runs lint

Add `--default` if you want to switch an existing registry default to the wiki you are setting up. Add `--no-dragonscale` only for deliberate V1-style compatibility or migration work.

## 3. Configure Named Vaults Manually

If you prefer to manage the registry directly, create:

```text
C:\Users\<you>\.config\llm-wiki-codex\vaults.json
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

Each key under `vaults` is a wiki alias. The same plugin can manage many vaults.

Validate the registry:

```powershell
node scripts/wiki-registry.js validate --registry C:\Users\you\.config\llm-wiki-codex\vaults.json
```

Resolve one alias:

```powershell
node scripts/wiki-registry.js resolve --wiki nutrition --registry C:\Users\you\.config\llm-wiki-codex\vaults.json
```

## 4. Initialize A Vault

In Codex, use:

```text
/wiki init --wiki nutrition
```

Or run the deterministic helper directly:

```powershell
node scripts/wiki-setup.js --wiki nutrition --vault D:\Wikis\nutrition --title "Nutrition Wiki"
node scripts/wiki-init.js --vault D:\Wikis\nutrition --title "Nutrition Wiki"
node scripts/wiki-index.js --vault D:\Wikis\nutrition
node scripts/wiki-lint.js --vault D:\Wikis\nutrition
```

Use `wiki-setup.js` when you want registry update plus vault initialization in one deterministic command. Use `wiki-init.js` when the registry is already correct and you only need vault-local assets.

Initialization writes only inside the target vault. It creates `.raw/`, `wiki/`, `_templates/`, `_attachments/`, vault-local `.obsidian/` config, starter canvases, a dashboard, and a vault-local `AGENTS.md`. It does not install Obsidian community plugins or change global Obsidian settings.

Obsidian community plugins are optional. Bases, CSS snippets, and canvases are vault-local browsing aids; Codex workflows operate on files and do not require live Obsidian automation.

V2 `wiki init` creates `.vault-meta/` by default. Inspect or maintain DragonScale state with:

```powershell
node scripts/wiki-dragonscale.js --vault <vault> status
node scripts/wiki-dragonscale.js --vault <vault> init
node scripts/wiki-dragonscale.js --vault <vault> address --peek
node scripts/wiki-dragonscale.js --vault <vault> boundary --json --top 5
node scripts/wiki-dragonscale.js --vault <vault> tile --peek --json
```

Use `node scripts/wiki-init.js --vault <vault> --title "Wiki" --no-dragonscale` only for deliberate V1-style compatibility tests or migration work.

For a structured operation prelude or explicit closeout, use:

```powershell
node scripts/wiki-operation.js --vault <vault> preflight
node scripts/wiki-operation.js --vault <vault> closeout --message "Operation summary"
```

`preflight` is read-only. `closeout` refreshes indexes, hot cache, optional log entry, and lint, but it does not mutate `.raw/`, reserve DragonScale addresses, install hooks, or commit changes.

Semantic tiling is local-only. Without a provider config, tiling returns `skipped-no-provider` and lint remains baseline-clean. For local review runs, create a JSON provider config:

```json
{
  "type": "local-token-overlap",
  "model": "token-overlap-v1",
  "review_threshold": 0.35,
  "error_threshold": 0.75
}
```

Then run:

```powershell
node scripts/wiki-dragonscale.js --vault <vault> tile --provider <provider.json> --report wiki/meta/tiling-report.md --json
```

Reports are confined to `wiki/meta/`, and cache data is written to `.vault-meta/tiling-cache.json`.

Open the initialized vault folder in Obsidian.

To inspect a finished small example before creating your own vault, open `examples/nutrition-demo-vault/`. It is a curated product-shaped vault with article and image provenance, compiled pages, a saved question, a research report, a thesis output, a canvas, and DragonScale metadata. It is not a runtime dependency.

Canvas helpers write `.canvas` JSON directly and can add vault-relative note, image, PDF, or attachment nodes:

```powershell
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition create --name research
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition add-file --canvas research --file wiki/reports/research-creatine.md
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition add-file --canvas research --file _attachments/chart.png
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition add-file --canvas research --file _attachments/paper.pdf
```

These helpers preserve unknown canvas metadata and do not require Obsidian REST API, MCP, CLI, GUI automation, or community plugins. Treat those integrations as optional, user-managed workflow aids rather than product installation steps.

## 5. Use The Wiki

```text
/wiki ingest D:\Downloads\source.md --wiki nutrition
/wiki ingest https://example.com/article --wiki nutrition
/wiki query "What do we know about creatine?" --wiki nutrition
/wiki research "creatine safety evidence" --wiki nutrition
/wiki canvas --wiki nutrition
/wiki lint --wiki nutrition
```

`/wiki query` is read-only unless you accept the save offer for a durable answer. `/wiki research` writes through by default unless you use `--plan`.

`/wiki ingest` accepts local text/Markdown files, HTTP(S) URLs, and local image files. URL ingest stores `.raw/articles/` provenance with readable cleanup status and hashes. Image ingest creates `.raw/images/` source records and only includes vision/OCR text when the agentic layer supplies it.

For deterministic local-source research postconditions, use:

```powershell
node scripts/wiki-research.js --vault D:\Wikis\nutrition plan --topic "Creatine" --deep --sources 8 --json
node scripts/wiki-research.js --vault D:\Wikis\nutrition plan --json
node scripts/wiki-query.js --vault D:\Wikis\nutrition plan --question "What do we know about creatine?" --mode deep --json
node scripts/wiki-research.js validate-lane-packet --packet D:\Downloads\academic-lane.json --json
node scripts/wiki-research.js --vault D:\Wikis\nutrition merge-lanes --topic "Creatine" --packet D:\Downloads\academic-lane.json --packet D:\Downloads\contrarian-lane.json --thesis --json
node scripts/wiki-research.js --vault D:\Wikis\nutrition run-local --topic "Creatine" --source D:\Downloads\source-a.md --source D:\Downloads\source-b.md --deep
```

`wiki-query.js plan` is read-only and can shape quick, standard, or deep query passes. `run-local` only orchestrates files already available to Codex. `merge-lanes` is the deterministic parent merge path for lane packets produced by agentic research workers. `--thesis` writes an optional linked thesis under `wiki/theses/` as a research output mode. None of these commands replace live source gathering in the agentic research workflow.

## Verification

Run the first-version deterministic suite:

```powershell
node tests/index.js
```

If the local environment supports Node test workers, this should also pass:

```powershell
node --test tests
```

The helper keeps the product Codex-only and local. It does not add editor-specific packaging, prompt mirrors, or any non-Node runtime layer.
