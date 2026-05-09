# Test Spec: Folder Parity Implementation Closure

## Required Checks

Run:

```powershell
node tests\index.js
```

Expected:

- All deterministic Node tests pass.
- Contract tests confirm forbidden first-version surfaces are absent.

## Focused Checks

For helper references:

```powershell
rg -n "/wiki scaffold|--save|--no-save" skills
```

Expected:

- No matches in active skills.

For init snapshot coverage:

```powershell
node tests\test-init.js
```

Expected:

- Init structure tests pass.
- Snapshot-style assertions pass for generated templates/assets.

## Manual Review Points

- New skills are helper surfaces, not public command wrappers.
- `wiki-ingest` treats URL cleanup as optional guidance, not a required dependency.
- Frontmatter reference separates compiled page schema from raw provenance schema.
- CSS snippets reference explains generated vault-local CSS without implying product-root `.obsidian/`.
- Snapshot fixtures or inline expectations avoid temp paths and date-dependent output.
