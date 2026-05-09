# Separate Reader Citations from Raw Provenance

We decided that saved query answers should use reader-facing citations to compiled wiki pages while retaining links back to immutable `.raw/` files for auditability. The compiled page should be pleasant to read in Obsidian, and the raw provenance should remain available for verification.

## Consequences

- Saved answers in `wiki/questions/` should cite concepts, source summaries, reports, theses, and other compiled pages in the body.
- Frontmatter or a provenance section should preserve links to `.raw/` source files.
- Audit workflows can trace claims back to original sources without forcing everyday readers into raw evidence files.
