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
node scripts/wiki-dragonscale.js --vault <vault> boundary --json --top 5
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
- Boundary scores ignore wikilinks inside fenced code blocks.
- Boundary items include score reasons such as outbound and inbound link counts so no-topic topic selection can explain why a page is suggested.

When `/wiki research --wiki <name>` has no topic, boundary suggestions are a selection UI, not permission to write. Ask the user to choose a candidate or provide an explicit topic before dispatching lanes or calling `merge-lanes`.

## Semantic Tiling Skip Semantics

Semantic tiling is dependency-aware.

- Run tiling when local embedding support is available.
- If embedding prerequisites are missing, emit an explicit skipped status.
- A skipped tiling check is not a baseline failure.
- Do not turn missing local dependencies into a broken vault status.

The deterministic baseline ships a local token-overlap provider for review and tests. Goal 15 also supports a precomputed local embeddings JSON provider. Both paths stay local, do not add npm dependencies, and do not call remote embedding endpoints.

```powershell
node scripts/wiki-dragonscale.js --vault <vault> tile --peek --json
node scripts/wiki-dragonscale.js --vault <vault> tile --provider <provider.json> --report wiki/meta/tiling-report.md --json
```

Token-overlap provider config:

```json
{
  "type": "local-token-overlap",
  "model": "token-overlap-v1",
  "review_threshold": 0.35,
  "error_threshold": 0.75
}
```

Precomputed embeddings provider config:

```json
{
  "type": "local-embedding-json",
  "model": "local-embedding-export-v1",
  "embeddings": "embeddings.json",
  "review_threshold": 0.35,
  "error_threshold": 0.75
}
```

The `embeddings` file is resolved relative to the provider config and must stay inside the vault. It is a JSON object keyed by vault-relative compiled page path:

```json
{
  "wiki/concepts/example.md": [0.1, 0.2, 0.3],
  "wiki/reports/example-report.md": [0.1, 0.25, 0.35]
}
```

Security boundary:

- Use precomputed local files for embedding-backed tiling.
- If a future local embedding service config includes an endpoint, it must be loopback-only (`localhost`, `127.0.0.1`, or `[::1]`).
- Non-loopback endpoints are rejected instead of called.
- Remote embedding APIs are not part of the deterministic helper contract.

Tiling statuses:

- `available`: local provider ran and no pair crossed review thresholds.
- `skipped-no-provider`: no local provider config was supplied.
- `skipped-no-model`: provider config exists but no local model name was supplied.
- `review`: one or more pairs crossed the review threshold.
- `error`: one or more pairs crossed the error threshold.

Tiling writes `.vault-meta/tiling-cache.json` unless `--peek` is used. Reports must stay under `wiki/meta/`; paths outside the vault are rejected. Lint maps skipped states to skipped checks, review pairs to warnings, and error pairs to errors.
