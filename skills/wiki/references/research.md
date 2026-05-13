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
3. Prefer the deterministic helper when it matches the task shape:
   - `node scripts/wiki-research.js --vault <vault> plan --topic "<topic>" [--deep] [--sources N] [--json]`
   - `node scripts/wiki-research.js --vault <vault> plan [--json]`
   - `node scripts/wiki-research.js validate-lane-packet --packet <file> [--json]`
   - `node scripts/wiki-research.js --vault <vault> merge-lanes --topic "<topic>" --packet <file> [--packet <file> ...] [--thesis] [--json]`
   - `node scripts/wiki-research.js --vault <vault> run-local --topic "<topic>" --source <file> [--source <file> ...] [--deep] [--summary "<summary>"] [--thesis] [--json]`
4. Treat `run-local` as a local-source substrate only. It does not gather live web sources or pretend to do autonomous web research.
5. Treat `merge-lanes` as the parent-owned deterministic merge path after lane agents return packets. Lane agents return source candidates, accepted sources, rejected sources, claims, evidence, caveats, confidence, status, and follow-ups; they do not mutate shared vault files.
6. Assign the topic across the selected lanes and keep the source budget explicit.
7. Gather sources and save immutable raw notes under `.raw/<type>/` with provenance frontmatter.
8. Compile or update `wiki/sources/`, `wiki/concepts/`, `wiki/entities/`, and `wiki/reports/`.
9. Include a claim table, evidence for, evidence against, caveats, confidence, rejected sources, blocked/skipped lanes, and durable follow-ups in the report.
10. Refresh `wiki/index.md`, sub-indexes, `wiki/log.md`, and `wiki/hot.md`.
11. Run structural provenance lint.

Research outputs should preserve source counts, linked compiled pages, and raw provenance paths so a later audit can trace claims. In DragonScale-enabled vaults, compiled research reports and optional theses should also keep stable `c-000001`-style addresses and synced `address_map` entries.

Use `--thesis` only as a `/wiki research` output mode. It writes `wiki/theses/thesis-<topic>.md` and links it from the report. Do not add a public `/wiki thesis` command.
