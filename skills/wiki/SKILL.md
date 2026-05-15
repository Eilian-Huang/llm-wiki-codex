---
name: wiki
description: >
  Router and status/setup entrypoint for the Codex-native, Codex-only Obsidian wiki companion.
  Handles /wiki and /wiki init, resolves named vaults from
  ~/.config/llm-wiki-codex/vaults.json, and delegates ingest, query, research,
  lint, and canvas work to operation-specific skills.
---

# Wiki

`/wiki` is the router. It owns named-vault resolution, setup/status checks, and
delegation to the operation-specific skills. The vault is the durable artifact;
chat is the control surface.

## References

Load these before acting:

- `references/commands.md`
- `references/vault-structure.md`
- `references/presets.md` when `/wiki init` includes `--preset research` or `--preset repo`.
- `references/dragonscale.md`
- `references/obsidian-optional-integrations.md` only when the user asks about optional Obsidian REST, MCP, CLI, or GUI integration.

Use repo-root `ROADMAP.md` for high-level roadmap direction. Treat `.omx/plans/` as detailed execution history.

## Prelude

Apply this prelude to every `/wiki` operation:

1. Resolve `--wiki <name>` with `node scripts/wiki-registry.js resolve --wiki <name>`.
2. Treat `--wiki <name>` as a named Obsidian vault selector, never as a topic folder.
3. Read `wiki/hot.md` first when it exists.
4. Read `wiki/index.md` or the relevant sub-index before opening many individual pages.
5. Treat `.raw/` as immutable after ingestion.
6. When `.vault-meta/` exists or the task touches V2 DragonScale behavior, read `references/dragonscale.md` before planning writes.
7. Use `node scripts/wiki-operation.js --vault <absolute-path> preflight` when a structured, read-only operation prelude is more reliable than manual inspection.

## Closeout

After meaningful writes from any routed operation:

1. Refresh indexes.
2. Append `wiki/log.md`.
3. Refresh `wiki/hot.md`.
4. Run lint.

For manual writes or multi-step operations, prefer `node scripts/wiki-operation.js --vault <absolute-path> closeout --message "<summary>"` to perform those closeout steps once. Do not treat this helper as a runtime hook, auto-commit hook, or replacement for operation-specific write postconditions.

Deterministic helpers:

- Registry: `node scripts/wiki-registry.js resolve --wiki <name>`
- First-run setup: `node scripts/wiki-setup.js --wiki <name> --vault <absolute-path> --title "<title>" [--preset research|repo] [--default] [--no-dragonscale]`
- Init: `node scripts/wiki-init.js --vault <absolute-path> --title "<title>" [--preset research|repo]`
- DragonScale V2: `node scripts/wiki-dragonscale.js --vault <vault> status`, `init`, `address --peek`, `boundary --json --top 5`, and `tile --peek --json`
- Operation lifecycle: `node scripts/wiki-operation.js --vault <absolute-path> preflight` and `node scripts/wiki-operation.js --vault <absolute-path> closeout --message "<summary>"`
- Query plan helper: `node scripts/wiki-query.js --vault <absolute-path> plan --question "<question>" --mode quick|standard|deep --json`
- Ingest helper: `node scripts/wiki-ingest.js --vault <absolute-path> --source <file-or-url> [--title "<title>"] [--force] [--extracted-text "<text>"]`
- Query save helper: `node scripts/wiki-query.js --vault <absolute-path> save --title "<title>" --question "<question>" --answer "<answer>" --source "wiki/sources/<page>.md"`
- Research report helper: `node scripts/wiki-research.js --vault <absolute-path> file-report --topic "<topic>" --summary "<summary>" --source "wiki/sources/<page>.md" [--thesis]`
- Research lane packet helper: `node scripts/wiki-research.js validate-lane-packet --packet <file> [--json]`
- Research lane merge helper: `node scripts/wiki-research.js --vault <absolute-path> merge-lanes --topic "<topic>" --packet <file> [--packet <file> ...] [--json]`
- Index: `node scripts/wiki-index.js --vault <absolute-path>`
- Lint: `node scripts/wiki-lint.js --vault <absolute-path>`
- Canvas: `node scripts/wiki-canvas.js --vault <absolute-path> ...`

## Routing

Do not inline every workflow in this router. Hand off to the dedicated skill once
the command is identified.

- `/wiki` -> load `references/commands.md` and report the resolved vault status.
- `/wiki init --wiki <name>` -> load `references/commands.md`, `references/vault-structure.md`, and `references/dragonscale.md`; if the alias is already registered, run init, index, and lint for the resolved vault, and if the alias is missing but the user provides a vault path plus title, use `node scripts/wiki-setup.js` to register and initialize it in one flow.
- `/wiki ingest <url|file> --wiki <name>` -> load `references/dragonscale.md` when `.vault-meta/` exists, then delegate to `wiki-ingest`.
- `/wiki query "<question>" --wiki <name>` -> delegate to `wiki-query`.
- `/wiki research "<topic|question>" --wiki <name> [--deep] [--plan] [--sources N]` -> load `references/dragonscale.md` when `.vault-meta/` exists, then delegate to `wiki-research`.
- `/wiki lint --wiki <name>` -> load `references/dragonscale.md` when `.vault-meta/` exists, then delegate to `wiki-lint`.
- `/wiki canvas --wiki <name>` -> delegate to `wiki-canvas`.

## `/wiki` Status Workflow

When the user runs `/wiki` without an operation:

1. Resolve the named vault.
2. Read `wiki/hot.md` and `wiki/index.md` when present.
3. Report whether the vault looks initialized by checking the expected `.raw/`, `wiki/`, and `wiki/canvases/` structure.
4. Summarize the most recent hot-cache or log activity when available.
5. If `.vault-meta/` exists, summarize the DragonScale state that matters to the user: address availability, fold status, boundary candidates when relevant, and semantic tiling status (`available`, `skipped-no-provider`, `skipped-no-model`, `review`, or `error`).
6. Suggest the next valid first-version command if setup is incomplete or the user needs a workflow handoff.

## `/wiki init` Workflow

`/wiki init` prepares the vault-local baseline. It is not a scaffold interview and
it does not create topic-specific structures on the fly.

1. Resolve the named vault to an absolute path.
   If the alias is not registered yet and the user supplies both a target vault path and title, run `node scripts/wiki-setup.js --wiki <name> --vault <absolute-path> --title "<title>"` instead of failing the first-run flow, forwarding `--preset research` or `--preset repo` when requested.
2. Load the command and vault-structure references.
3. Run `node scripts/wiki-init.js --vault <absolute-path> --title "<title>"`, adding `--preset research` or `--preset repo` only when explicitly requested.
4. Run `node scripts/wiki-index.js --vault <absolute-path>`.
5. Run `node scripts/wiki-lint.js --vault <absolute-path>`.
6. Report the initialized or preserved vault assets and the next recommended operation.

## Guardrails

- Keep the first-version command surface limited to init, ingest, query, research, lint, and canvas.
- DragonScale is default-on in V2, but remains vault-local. Do not add global Obsidian settings or multi-runtime packaging.
- Do not reintroduce separate save or autonomous-research command surfaces.
- Query answers stay conversational unless the user explicitly accepts a save offer.
- Research writes through by default unless the user invoked `--plan`.
- Deferred commands remain future work: inventory, dataset, audit, output, assess, ingest-collection, and thesis.
