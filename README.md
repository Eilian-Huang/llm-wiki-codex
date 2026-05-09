# LLM Wiki Codex

Codex-native Obsidian wiki companion based on Karpathy's LLM Wiki pattern, using the claude-obsidian vault shape and llm-wiki-style research/provenance ideas.

The wiki is the durable artifact. Chat is the control surface.

## Install

See [docs/install-guide.md](docs/install-guide.md) for local Codex setup, named vault registry configuration, and first vault initialization.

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

## Vault Structure

```text
<vault>/
  .raw/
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
node scripts/wiki-init.js --vault D:\Wikis\nutrition --title "Nutrition Wiki"
node scripts/wiki-index.js --vault D:\Wikis\nutrition
node scripts/wiki-lint.js --vault D:\Wikis\nutrition
```

The init script creates vault-local Obsidian assets only: starter canvases, graph/app/appearance/core plugin JSON, CSS snippets, templates, dashboard files, `wiki/getting-started.md`, and a vault-local `AGENTS.md`. It does not install Obsidian community plugins or change global Obsidian settings.

## Workflow Helpers

Agentic synthesis remains in the skills. These zero-dependency scripts make the write-through postconditions deterministic and testable:

```powershell
node scripts/wiki-ingest.js --vault D:\Wikis\nutrition --source D:\Downloads\source.md --title "Source Title"
node scripts/wiki-query.js --vault D:\Wikis\nutrition save --title "Creatine Answer" --question "What is creatine?" --answer "..." --source "wiki/sources/source-title.md"
node scripts/wiki-research.js --vault D:\Wikis\nutrition file-report --topic "Creatine" --summary "..." --source "wiki/sources/source-title.md"
```

Canvas helpers:

```powershell
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition create --name research
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition status --canvas research
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition add-text --canvas research --text "## Open Questions"
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition zone --canvas research --label Studies --color 5
node scripts/wiki-canvas.js --vault D:\Wikis\nutrition add-file --canvas research --file wiki/reports/research-creatine.md
```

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
