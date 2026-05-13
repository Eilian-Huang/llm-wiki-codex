---
name: wiki-canvas
description: >
  Operation surface for /wiki canvas. Resolves a named vault, reads hot cache and
  index first, manages file-based Obsidian canvases, and closes canvas writes with
  index, log, hot-cache, and lint updates.
---

# Wiki Canvas

`/wiki canvas` is the visual board workflow for the vault. First-version support is
file-based and centered on deterministic canvas files under `wiki/canvases/`.

## References

Load these before acting:

- `../wiki/references/commands.md`
- `../wiki/references/canvas.md`
- `../wiki/references/obsidian-optional-integrations.md` only if the user asks about REST, MCP, CLI, or live Obsidian automation.

## Prelude

1. Resolve `--wiki <name>` to the target vault path.
2. Read `wiki/hot.md` first.
3. Read `wiki/index.md` before attaching report or concept pages to a canvas.

## Workflow

1. Treat the command with no canvas sub-operation as a status check for the resolved vault.
2. For create operations, run `node scripts/wiki-canvas.js --vault <absolute-path> create --name <name>`.
3. For note, image, PDF, or attachment nodes, run `node scripts/wiki-canvas.js --vault <absolute-path> add-file --canvas <name> --file <vault-relative-path>`.
4. Keep file paths vault-relative and inside the vault.
5. Preserve existing canvas JSON fields that the helper does not understand.
6. Use canvas writes to complement the compiled wiki, not replace it.

## Closeout

After any canvas write:

1. Run `node scripts/wiki-operation.js --vault <absolute-path> closeout --message "<summary>"` for the shared index/log/hot/lint closeout.
2. If you need finer control, refresh indexes, append one concise canvas log entry, refresh `wiki/hot.md`, and run lint directly.

## Guardrails

- Do not skip the hot-cache prelude for visual work.
- Do not promise unsupported first-version canvas operations beyond status, create, add-text, zone, and add-file.
- Do not use absolute paths inside `.canvas` file references.
- Do not use Obsidian REST, MCP, or GUI automation for the baseline canvas path.
