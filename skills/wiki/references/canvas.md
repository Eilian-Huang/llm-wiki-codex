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
```

File node paths are vault-relative. Repeated `add-file` calls must not duplicate nodes.
