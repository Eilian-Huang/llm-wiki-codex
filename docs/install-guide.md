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

The repo also includes `.codex-plugin/plugin.json` for plugin packaging metadata. The plugin is the intended distribution shape; the symlink is the local development path.

## 2. Configure Named Vaults

Create the registry file:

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

## 3. Initialize A Vault

In Codex, use:

```text
/wiki init --wiki nutrition
```

Or run the deterministic helper directly:

```powershell
node scripts/wiki-init.js --vault D:\Wikis\nutrition --title "Nutrition Wiki"
node scripts/wiki-index.js --vault D:\Wikis\nutrition
node scripts/wiki-lint.js --vault D:\Wikis\nutrition
```

Initialization writes only inside the target vault. It creates `.raw/`, `wiki/`, `_templates/`, `_attachments/`, vault-local `.obsidian/` config, starter canvases, a dashboard, and a vault-local `AGENTS.md`. It does not install Obsidian community plugins or change global Obsidian settings.

Open the initialized vault folder in Obsidian.

## 4. Use The Wiki

```text
/wiki ingest D:\Downloads\source.md --wiki nutrition
/wiki query "What do we know about creatine?" --wiki nutrition
/wiki research "creatine safety evidence" --wiki nutrition
/wiki canvas --wiki nutrition
/wiki lint --wiki nutrition
```

`/wiki query` is read-only unless you accept the save offer for a durable answer. `/wiki research` writes through by default unless you use `--plan`.

## Verification

Run the first-version deterministic suite:

```powershell
node tests/index.js
```

If the local environment supports Node test workers, this should also pass:

```powershell
node --test tests
```

## Current Simplification Gap

The current local setup still requires manually creating `vaults.json`. The intended improvement is a first-run helper that registers a named vault and initializes it in one flow, while still preserving multi-vault support.
