# Research

`/wiki research` is write-through by default. It should produce durable vault changes, not only a chat answer.

Default lanes:

- academic
- technical
- applied
- trends
- contrarian

`--deep` adds:

- historical
- adjacent
- data

Workflow:

1. Resolve the named vault and read `wiki/hot.md` plus `wiki/index.md`.
2. If `--plan` is present, produce a short research plan and stop for confirmation.
3. Assign the topic across the selected lanes.
4. Gather sources and save immutable raw notes under `.raw/<type>/` with provenance frontmatter.
5. Compile or update `wiki/sources/`, `wiki/concepts/`, `wiki/entities/`, and `wiki/reports/`.
6. Include contradictions, confidence, open questions, and durable follow-ups in the report.
7. Refresh `wiki/index.md`, sub-indexes, `wiki/log.md`, and `wiki/hot.md`.
8. Run structural provenance lint.

Research outputs should preserve source counts, linked compiled pages, and raw provenance paths so a later audit can trace claims.
