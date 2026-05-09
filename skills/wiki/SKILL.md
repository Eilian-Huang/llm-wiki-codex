---
name: wiki
description: >
  Router and status/setup entrypoint for the Codex-native Obsidian wiki companion.
  Handles /wiki and /wiki init, resolves named vaults from
  ~/.config/llm-wiki-codex/vaults.json, and delegates ingest, query, research,
  lint, and canvas work to operation-specific skills.
---

# Wiki

`/wiki` is the router. It owns named-vault resolution, setup/status checks, and
delegation to the operation-specific skills. The vault is the durable artifact;
chat is the control surface.

## Prelude

Apply this prelude to every `/wiki` operation:

1. Resolve `--wiki <name>` with `node scripts/wiki-registry.js resolve --wiki <name>`.
2. Treat `--wiki <name>` as a named Obsidian vault selector, never as a topic folder.
3. Read `wiki/hot.md` first when it exists.
4. Read `wiki/index.md` or the relevant sub-index before opening many individual pages.
5. Treat `.raw/` as immutable after ingestion.

## Closeout

After meaningful writes from any routed operation:

1. Refresh indexes.
2. Append `wiki/log.md`.
3. Refresh `wiki/hot.md`.
4. Run lint.

Deterministic helpers:

- Registry: `node scripts/wiki-registry.js resolve --wiki <name>`
- Init: `node scripts/wiki-init.js --vault <absolute-path> --title "<title>"`
- Ingest helper: `node scripts/wiki-ingest.js --vault <absolute-path> --source <file> [--title "<title>"]`
- Query save helper: `node scripts/wiki-query.js --vault <absolute-path> save --title "<title>" --question "<question>" --answer "<answer>" --source "wiki/sources/<page>.md"`
- Research report helper: `node scripts/wiki-research.js --vault <absolute-path> file-report --topic "<topic>" --summary "<summary>" --source "wiki/sources/<page>.md"`
- Index: `node scripts/wiki-index.js --vault <absolute-path>`
- Lint: `node scripts/wiki-lint.js --vault <absolute-path>`
- Canvas: `node scripts/wiki-canvas.js --vault <absolute-path> ...`

## Routing

Do not inline every workflow in this router. Hand off to the dedicated skill once
the command is identified.

- `/wiki` -> load `references/commands.md` and report the resolved vault status.
- `/wiki init --wiki <name>` -> load `references/commands.md` and `references/vault-structure.md`, then run init, index, and lint for the resolved vault.
- `/wiki ingest <url|file> --wiki <name>` -> delegate to `wiki-ingest`.
- `/wiki query "<question>" --wiki <name>` -> delegate to `wiki-query`.
- `/wiki research "<topic|question>" --wiki <name> [--deep] [--plan] [--sources N]` -> delegate to `wiki-research`.
- `/wiki lint --wiki <name>` -> delegate to `wiki-lint`.
- `/wiki canvas --wiki <name>` -> delegate to `wiki-canvas`.

## `/wiki` Status Workflow

When the user runs `/wiki` without an operation:

1. Resolve the named vault.
2. Read `wiki/hot.md` and `wiki/index.md` when present.
3. Report whether the vault looks initialized by checking the expected `.raw/`, `wiki/`, and `wiki/canvases/` structure.
4. Summarize the most recent hot-cache or log activity when available.
5. Suggest the next valid first-version command if setup is incomplete or the user needs a workflow handoff.

## `/wiki init` Workflow

`/wiki init` prepares the vault-local baseline. It is not a scaffold interview and
it does not create topic-specific structures on the fly.

1. Resolve the named vault to an absolute path.
2. Load the command and vault-structure references.
3. Run `node scripts/wiki-init.js --vault <absolute-path> --title "<title>"`.
4. Run `node scripts/wiki-index.js --vault <absolute-path>`.
5. Run `node scripts/wiki-lint.js --vault <absolute-path>`.
6. Report the initialized or preserved vault assets and the next recommended operation.

## Guardrails

- Keep the first-version command surface limited to init, ingest, query, research, lint, and canvas.
- Do not reintroduce separate save or autonomous-research command surfaces.
- Query answers stay conversational unless the user explicitly accepts a save offer.
- Research writes through by default unless the user invoked `--plan`.
- Deferred commands remain future work: inventory, dataset, audit, output, assess, ingest-collection, and thesis.
