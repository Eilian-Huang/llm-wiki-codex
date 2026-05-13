# Canvas

Canvas support is file-based. Codex writes `.canvas` JSON files under:

```text
wiki/canvases/<name>.canvas
```

Create a canvas:

```powershell
node scripts/wiki-canvas.js --vault <absolute-path> create --name research
```

Check status or add structure:

```powershell
node scripts/wiki-canvas.js --vault <absolute-path> status --canvas research
node scripts/wiki-canvas.js --vault <absolute-path> add-text --canvas research --text "## Open Questions"
node scripts/wiki-canvas.js --vault <absolute-path> zone --canvas research --label Studies --color 5
```

Add a file node:

```powershell
node scripts/wiki-canvas.js --vault <absolute-path> add-file --canvas research --file wiki/reports/protein-timing.md
node scripts/wiki-canvas.js --vault <absolute-path> add-file --canvas research --file _attachments/chart.png
node scripts/wiki-canvas.js --vault <absolute-path> add-file --canvas research --file _attachments/paper.pdf
```

File node paths are vault-relative and must stay inside the vault. Repeated `add-file` calls must not duplicate nodes.

The helper preserves unknown canvas JSON fields so Obsidian-owned metadata is not discarded. Image and PDF file nodes use larger default dimensions than note nodes, but they remain ordinary Obsidian `type: "file"` canvas nodes.

The baseline is filesystem-only. Do not require Obsidian REST API, MCP, GUI automation, or community plugin installation for canvas operations.
