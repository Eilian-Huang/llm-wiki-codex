---
name: wiki-research
description: >
  Operation surface for /wiki research. Resolves a named vault, reads hot cache and
  index first, runs write-through research by default, preserves raw provenance,
  and closes with index, log, hot-cache, lint, and V2 DragonScale updates when present.
---

# Wiki Research

`/wiki research` produces durable vault changes by default. The research result is
not complete until sources, compiled pages, and follow-up state are written back to
the wiki.

## References

Load these before acting:

- `../wiki/references/commands.md`
- `../wiki/references/dragonscale.md`
- `../wiki/references/research.md`
- `../wiki/references/vault-structure.md`
- `references/live-orchestration.md` when live multi-agent source gathering is needed.
- `references/quality-review.md` when reviewing a filed research report for source-support quality.

## Prelude

1. Resolve `--wiki <name>` to the target vault path.
2. Read `wiki/hot.md` first.
3. Read `wiki/index.md` and relevant sub-indexes before opening many compiled pages.
4. Start from the existing vault context before broadening to web or source gathering.

## Workflow

1. If the user passed `--plan`, produce a short research plan and stop for confirmation before any write-through work.
2. Without `--plan`, treat research as write-through by default.
3. Use the default lanes `academic`, `technical`, `applied`, `trends`, and `contrarian`.
4. Add `historical`, `adjacent`, and `data` when the user passed `--deep`.
5. Gather sources, preserve immutable raw notes under `.raw/`, and keep provenance paths auditable.
6. Create or update the relevant compiled pages under `wiki/sources/`, `wiki/concepts/`, `wiki/entities/`, and `wiki/reports/`.
7. Preserve contradictions, confidence, open questions, and durable follow-ups in the report.
8. When `scripts/wiki-research.js` exists, prefer it for deterministic plan and local write-through postconditions:
   - `plan` shapes lanes, source budget, and DragonScale boundary suggestions without writing.
   - `plan` without a topic returns boundary-first topic selection when DragonScale candidates exist; it does not write.
   - `validate-lane-packet` checks one lane packet returned by a research lane.
   - `merge-lanes` is the parent-owned deterministic merge path for accepted lane packets and can write an optional thesis with `--thesis`.
   - `run-local` is a local-source substrate only; it ingests provided files, files one report, and closes with lint-safe vault updates.
   - `file-report` remains the deterministic report writer once compiled source pages already exist and can write an optional thesis with `--thesis`.
9. When `.vault-meta/` exists, use `../wiki/references/dragonscale.md` for boundary-first topic suggestions and keep address reservation single-writer in the parent operation so compiled query/report pages reuse stable addresses and keep `.raw/.manifest.json.address_map` in sync.

## Live Multi-Agent Research

The parent operation owns all shared writes. Use subagents only for independent lane research when they can return bounded packets.

Before spawning lane agents, load `references/live-orchestration.md` and use its copy-ready lane prompts and parent merge checklist. The reference is the canonical live-run recipe; this section is the short contract.

Lane agents may gather source candidates and read public/local material, but they must not mutate:

- `.raw/`
- `.vault-meta/`
- `wiki/index.md`
- `wiki/log.md`
- `wiki/hot.md`

Lane packet schema:

```json
{
  "lane": "academic",
  "query": "search angle or subquestion",
  "source_candidates": [{ "title": "Candidate", "source": "https://example.com", "reason": "why it matters" }],
  "accepted_sources": ["D:/Downloads/source.md", "https://example.com/article"],
  "rejected_sources": [{ "source": "https://example.com/forum", "reason": "low provenance" }],
  "claims": [{ "claim": "Claim text.", "source": "source label" }],
  "evidence_for": ["Evidence supporting the main claim."],
  "evidence_against": ["Evidence or source gap against the claim."],
  "caveats": ["Scope limitation to preserve in the report."],
  "confidence": "medium",
  "status": "complete",
  "followups": ["Next source to find."]
}
```

Allowed statuses: `complete`, `partial`, `blocked`, and `skipped`.

Parent closeout:

1. Validate each packet with `node scripts/wiki-research.js validate-lane-packet --packet <file> --json`.
2. Merge accepted packets with `node scripts/wiki-research.js --vault <vault> merge-lanes --topic "<topic>" --packet <file> ... --json`.
3. Inspect skipped/blocked lanes and preserve them as report follow-ups.
4. Run lint before claiming the research is filed.

Reports should include a claim table, evidence for, evidence against, caveats, confidence, rejected sources, and durable follow-ups. When the synthesis should become a tracked working claim, use `--thesis` to file `wiki/theses/thesis-<topic>.md` from the same research operation. Do not introduce a separate `/wiki thesis` command.

For report quality review, run `node scripts/wiki-quality.js evaluate-report --report <report.md> --json` and load `references/quality-review.md`. Treat the result as source-support and structure evidence only; it does not verify external truth.

For durable follow-up maintenance, run `node scripts/wiki-followups.js --vault <absolute-path> --json` to inspect the aggregate backlog across reports, theses, and saved questions. Add `--write` only when the user wants the explicit `wiki/meta/followups.md` summary artifact. Promote selected, source-seeking follow-ups into future `/goal` objectives or `/wiki research --plan` prompts; do not add a public inventory or tasks command.

## Closeout

After any write-through research pass:

1. If `run-local`, `merge-lanes`, or `file-report` already performed index/log/hot updates, inspect the result and continue to lint verification.
2. For manual parent-owned research writes, run `node scripts/wiki-operation.js --vault <absolute-path> closeout --message "<summary>"`.
3. If you need finer control, refresh indexes, append one concise research log entry, refresh `wiki/hot.md`, and run lint directly.
4. Do not let lane agents run closeout; the parent operation owns shared files.

## Guardrails

- Do not treat research as chat-only unless the user explicitly invoked `--plan`.
- Do not introduce a separate autonomous-research command surface.
- Do not describe the deterministic runner as live web research; it only orchestrates local `--source` inputs.
- Do not skip raw provenance preservation.
- Do not drop source counts or compiled-page links from the final filed report.
- Do not turn missing local embedding support into a failed semantic-tiling requirement; report it as skipped.
