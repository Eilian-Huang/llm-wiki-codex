# DragonScale

DragonScale is the V2 default-on memory layer for named vaults. It is vault-local and Codex-only. It should be consulted whenever a vault has `.vault-meta/` or a task touches V2 address, fold, or tiling behavior.

## `.vault-meta/`

`.vault-meta/` stores DragonScale state inside the vault.

Typical contents include:

- address counters
- reserved address mappings
- fold state and fold identifiers
- rollout or repair metadata
- semantic tiling thresholds or dependency notes

Keep this state inside the vault. Do not move it to global Obsidian settings or a non-Codex packaging layer.

## Address Format

DragonScale page addresses use a stable `c-000001` shape.

- The first reserved address is `c-000001`.
- Address allocation is single-writer.
- Parent operations own address reservation and shared manifest mutation.
- Parallel child agents may propose content, but they do not reserve addresses.
- Never reuse an address within a vault.
- For compiled pages, reuse an existing valid page address when present; otherwise reserve one and sync `.raw/.manifest.json.address_map`.
- Saved query pages and filed research reports should follow the same compiled-page address contract when `.vault-meta/` exists.

Use `--peek` to inspect the next address without reserving it.

```powershell
node scripts/wiki-dragonscale.js --vault <vault> status
node scripts/wiki-dragonscale.js --vault <vault> init
node scripts/wiki-dragonscale.js --vault <vault> address --peek
```

In V2, `node scripts/wiki-init.js --vault <vault> --title "<title>"` provisions this state by default. Use a V1-style no-DragonScale init only for compatibility tests or explicit migration work.

## Fold Behavior

DragonScale folds are extractive and flat.

- Fold the latest log entries into a deterministic summary note.
- Keep the source pages and log history intact.
- Write fold artifacts under `wiki/folds/`.
- Detect duplicate folds by deterministic fold id and existing fold files.

## Boundary-First Research

DragonScale should suggest research from the edges of the current knowledge graph, not from the center.

Good boundary prompts:

- missing links between related pages
- contradictions between source pages
- adjacent terms that appear together but lack a page
- unresolved claims that need a follow-up source
- seams between domains or topic clusters

Use these suggestions to steer research lanes, not to auto-write content.

When the deterministic research helper emits a boundary block, treat it as a suggestion surface:

- `status: skipped` means DragonScale metadata is absent, so no boundary probe is available yet.
- `status: available` means the helper found edge pages worth probing and included compact suggestions in the plan output.

When `/wiki research --wiki <name>` has no topic, boundary suggestions are a selection UI, not permission to write. Ask the user to choose a candidate or provide an explicit topic before dispatching lanes or calling `merge-lanes`.

## Semantic Tiling Skip Semantics

Semantic tiling is dependency-aware.

- Run tiling when local embedding support is available.
- If embedding prerequisites are missing, emit an explicit skipped status.
- A skipped tiling check is not a baseline failure.
- Do not turn missing local dependencies into a broken vault status.
