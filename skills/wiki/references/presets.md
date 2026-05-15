# Init Presets

`/wiki init` has a small optional preset layer for domain onboarding. Presets stay inside the init flow; they do not add public commands, Obsidian plugin requirements, editor bundles, or automation hooks.

Use the deterministic helper form:

```powershell
node scripts/wiki-init.js --vault <absolute-path> --title "<title>" --preset research
node scripts/wiki-init.js --vault <absolute-path> --title "<title>" --preset repo
```

Omit `--preset` for the canonical default vault shape. Default init output must remain byte-stable.

## `research`

Use for literature reviews, source comparison, or research-heavy vaults.

Adds folders:

- `.raw/papers/literature/`
- `.raw/data/datasets/`
- `wiki/meta/presets/`

Adds templates:

- `_templates/research-evidence.md`
- `_templates/research-lane-packet.md`

Adds reference page:

- `wiki/meta/presets/research.md`

## `repo`

Use for repository analysis, architecture mapping, or implementation research vaults.

Adds folders:

- `.raw/repos/snapshots/`
- `.raw/repos/patches/`
- `wiki/meta/presets/`

Adds templates:

- `_templates/repo-map.md`
- `_templates/repo-decision.md`

Adds reference page:

- `wiki/meta/presets/repo.md`

## Guardrails

- Do not use presets to add new public commands.
- Do not add `CLAUDE.md`, `GEMINI.md`, `.windsurf/`, `.claude-plugin/`, generated prompt mirrors, or community plugin assumptions.
- Keep preset pages under `wiki/meta/` unless a future operation has real raw provenance and DragonScale address handling for compiled pages.
- Invalid preset names should fail clearly instead of silently falling back to default init.
