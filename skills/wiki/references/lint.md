# Lint

First-version lint is structural provenance lint. It checks:

- required directories and files
- compiled page frontmatter
- raw source provenance frontmatter
- Markdown links
- wikilinks
- `.raw/.manifest.json`
- compiled page `provenance.raw`
- stale `wiki/index.md`
- overlong `wiki/hot.md`
- orphan compiled pages
- duplicate wiki filename stems
- empty sections
- research report linkage to sources, concepts, and entities

Run:

```powershell
node scripts/wiki-lint.js --vault <absolute-path>
node scripts/wiki-lint.js --vault <absolute-path> --json
```

This lint does not perform external fact checking, stale-claim adjudication, semantic tiling, or DragonScale validation in the first version.

In V2, DragonScale validation is default-on when `.vault-meta/` exists. Address and metadata checks should run as baseline lint. Semantic tiling should run when local embedding dependencies are available and otherwise report an explicit skipped status.
