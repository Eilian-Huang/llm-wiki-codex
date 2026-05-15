# Live Research Orchestration

Use this reference when `/wiki research` needs live source gathering through Codex subagents. The deterministic scripts validate and merge lane packets; they do not perform autonomous live research by themselves.

## Parent Responsibilities

The parent operation owns the vault and all shared writes.

1. Resolve `--wiki <name>` to an absolute vault path.
2. Run or manually perform preflight:
   `node scripts/wiki-operation.js --vault <vault> preflight`
3. Read `wiki/hot.md`, `wiki/index.md`, and relevant sub-indexes.
4. Generate the lane plan:
   `node scripts/wiki-research.js --vault <vault> plan --topic "<topic>" [--deep] [--sources N] --json`
5. Spawn lane subagents only when independent source gathering will improve the result.
6. Give each lane exactly one lane prompt from this file.
7. Require each lane to return one JSON lane packet and no vault writes.
8. Validate every packet:
   `node scripts/wiki-research.js validate-lane-packet --packet <packet.json> --json`
9. Merge accepted packets:
   `node scripts/wiki-research.js --vault <vault> merge-lanes --topic "<topic>" --packet <packet.json> ... [--thesis] --json`
10. Inspect blocked, skipped, or low-confidence lanes and preserve them as report follow-ups.
11. Verify lint before claiming the research is filed.

## Lane Write Boundary

Lane agents may read public web pages, local source files explicitly provided by the parent, and relevant compiled wiki pages supplied in the prompt. Lane agents must not write to or mutate:

- `.raw/`
- `.vault-meta/`
- `wiki/index.md`
- `wiki/log.md`
- `wiki/hot.md`
- any vault file

Only the parent operation may ingest sources, reserve DragonScale addresses, update manifests, refresh indexes, append logs, refresh hot cache, or run closeout.

## Packet Contract

Return JSON only. Do not wrap the JSON in Markdown. The packet must match:

```json
{
  "lane": "academic",
  "query": "search angle or subquestion",
  "source_candidates": [
    { "title": "Candidate", "source": "https://example.com", "reason": "why it matters" }
  ],
  "accepted_sources": ["https://example.com/article"],
  "rejected_sources": [
    { "source": "https://example.com/forum", "reason": "low provenance" }
  ],
  "claims": [
    { "claim": "Claim text.", "source": "source label or URL" }
  ],
  "evidence_for": ["Evidence supporting a claim."],
  "evidence_against": ["Evidence, absence, or contradiction against a claim."],
  "caveats": ["Scope limitation to preserve."],
  "confidence": "medium",
  "status": "complete",
  "followups": ["Next source to find."]
}
```

Allowed statuses: `complete`, `partial`, `blocked`, `skipped`.

Use `complete` only when the lane found usable accepted sources. Use `partial` when evidence is useful but incomplete. Use `blocked` when the lane tried but cannot return reliable sources. Use `skipped` when the lane should not run for the topic or source budget.

## Shared Prompt Frame

Use this frame for every lane and replace the bracketed values.

```text
You are the [LANE] research lane for /wiki research.

Topic: [TOPIC]
Named vault: [WIKI NAME]
Vault path: [ABSOLUTE VAULT PATH]
Lane objective: [OBJECTIVE]
Source budget: [N]
Existing context supplied by parent:
[HOT OR INDEX EXCERPT]

Task:
- Gather source candidates for this lane.
- Prefer durable, attributable sources over summaries with unclear provenance.
- Record rejected or low-quality sources with reasons.
- Extract claims, evidence for, evidence against, caveats, confidence, and follow-ups.

Boundaries:
- Do not write to .raw/, .vault-meta/, wiki/index.md, wiki/log.md, wiki/hot.md, or any vault file.
- Do not reserve DragonScale addresses.
- Do not run wiki-ingest, wiki-research merge-lanes, wiki-operation closeout, git add, git commit, or Obsidian automation.
- Return JSON only, matching the lane packet schema.

JSON packet requirements:
- lane must be "[LANE]".
- status must be one of complete, partial, blocked, skipped.
- accepted_sources must contain only URLs or local paths that the parent can ingest.
- rejected_sources must include a reason for each rejected source.
- If no credible accepted source exists, set status to blocked or skipped and explain with caveats/followups.
```

## Default Lane Prompts

### Academic

```text
You are the academic research lane for /wiki research.

Topic: [TOPIC]
Named vault: [WIKI NAME]
Vault path: [ABSOLUTE VAULT PATH]
Lane objective: Find formal, research-grade, peer-reviewed, standards, or institutional evidence about [TOPIC].
Source budget: [N]
Existing context supplied by parent:
[HOT OR INDEX EXCERPT]

Task:
- Gather source candidates from papers, formal reviews, standards, institutional publications, or primary documentation.
- Prefer durable, attributable sources over summaries with unclear provenance.
- Record rejected or low-quality sources with reasons.
- Extract claims, evidence for, evidence against, caveats, confidence, and follow-ups.

Boundaries:
- Do not write to .raw/, .vault-meta/, wiki/index.md, wiki/log.md, wiki/hot.md, or any vault file.
- Do not reserve DragonScale addresses.
- Do not run wiki-ingest, wiki-research merge-lanes, wiki-operation closeout, git add, git commit, or Obsidian automation.
- Return JSON only, matching the lane packet schema.

JSON packet requirements:
- lane must be "academic".
- status must be one of complete, partial, blocked, skipped.
- accepted_sources must contain only URLs or local paths that the parent can ingest.
- rejected_sources must include a reason for each rejected source.
- If no credible accepted source exists, set status to blocked or skipped and explain with caveats/followups.
```

### Technical

```text
You are the technical research lane for /wiki research.

Topic: [TOPIC]
Named vault: [WIKI NAME]
Vault path: [ABSOLUTE VAULT PATH]
Lane objective: Capture mechanisms, implementation details, architecture, protocols, APIs, or operational constraints around [TOPIC].
Source budget: [N]
Existing context supplied by parent:
[HOT OR INDEX EXCERPT]

Task:
- Gather source candidates from official docs, source repositories, specifications, technical reports, or implementation notes.
- Prefer durable, attributable sources over summaries with unclear provenance.
- Record rejected or low-quality sources with reasons.
- Extract claims, evidence for, evidence against, caveats, confidence, and follow-ups.

Boundaries:
- Do not write to .raw/, .vault-meta/, wiki/index.md, wiki/log.md, wiki/hot.md, or any vault file.
- Do not reserve DragonScale addresses.
- Do not run wiki-ingest, wiki-research merge-lanes, wiki-operation closeout, git add, git commit, or Obsidian automation.
- Return JSON only, matching the lane packet schema.

JSON packet requirements:
- lane must be "technical".
- status must be one of complete, partial, blocked, skipped.
- accepted_sources must contain only URLs or local paths that the parent can ingest.
- rejected_sources must include a reason for each rejected source.
- If no credible accepted source exists, set status to blocked or skipped and explain with caveats/followups.
```

### Applied

```text
You are the applied research lane for /wiki research.

Topic: [TOPIC]
Named vault: [WIKI NAME]
Vault path: [ABSOLUTE VAULT PATH]
Lane objective: Track practical usage patterns, workflows, decision guidance, field constraints, and failure modes for [TOPIC].
Source budget: [N]
Existing context supplied by parent:
[HOT OR INDEX EXCERPT]

Task:
- Gather source candidates from practice guides, case studies, credible field reports, official examples, or operational writeups.
- Prefer durable, attributable sources over summaries with unclear provenance.
- Record rejected or low-quality sources with reasons.
- Extract claims, evidence for, evidence against, caveats, confidence, and follow-ups.

Boundaries:
- Do not write to .raw/, .vault-meta/, wiki/index.md, wiki/log.md, wiki/hot.md, or any vault file.
- Do not reserve DragonScale addresses.
- Do not run wiki-ingest, wiki-research merge-lanes, wiki-operation closeout, git add, git commit, or Obsidian automation.
- Return JSON only, matching the lane packet schema.

JSON packet requirements:
- lane must be "applied".
- status must be one of complete, partial, blocked, skipped.
- accepted_sources must contain only URLs or local paths that the parent can ingest.
- rejected_sources must include a reason for each rejected source.
- If no credible accepted source exists, set status to blocked or skipped and explain with caveats/followups.
```

### Trends

```text
You are the trends research lane for /wiki research.

Topic: [TOPIC]
Named vault: [WIKI NAME]
Vault path: [ABSOLUTE VAULT PATH]
Lane objective: Identify current movement, adoption, momentum, changing viewpoints, or recent developments around [TOPIC].
Source budget: [N]
Existing context supplied by parent:
[HOT OR INDEX EXCERPT]

Task:
- Gather source candidates from recent official updates, release notes, market/field reports, changelogs, or time-sensitive primary sources.
- Prefer durable, attributable sources over summaries with unclear provenance.
- Record rejected or low-quality sources with reasons.
- Extract claims, evidence for, evidence against, caveats, confidence, and follow-ups.

Boundaries:
- Do not write to .raw/, .vault-meta/, wiki/index.md, wiki/log.md, wiki/hot.md, or any vault file.
- Do not reserve DragonScale addresses.
- Do not run wiki-ingest, wiki-research merge-lanes, wiki-operation closeout, git add, git commit, or Obsidian automation.
- Return JSON only, matching the lane packet schema.

JSON packet requirements:
- lane must be "trends".
- status must be one of complete, partial, blocked, skipped.
- accepted_sources must contain only URLs or local paths that the parent can ingest.
- rejected_sources must include a reason for each rejected source.
- If no credible accepted source exists, set status to blocked or skipped and explain with caveats/followups.
```

### Contrarian

```text
You are the contrarian research lane for /wiki research.

Topic: [TOPIC]
Named vault: [WIKI NAME]
Vault path: [ABSOLUTE VAULT PATH]
Lane objective: Look for disagreements, negative evidence, failure modes, anti-consensus takes, and boundary conditions for [TOPIC].
Source budget: [N]
Existing context supplied by parent:
[HOT OR INDEX EXCERPT]

Task:
- Gather source candidates that challenge the dominant framing or expose limitations.
- Prefer durable, attributable sources over summaries with unclear provenance.
- Record rejected or low-quality sources with reasons.
- Extract claims, evidence for, evidence against, caveats, confidence, and follow-ups.

Boundaries:
- Do not write to .raw/, .vault-meta/, wiki/index.md, wiki/log.md, wiki/hot.md, or any vault file.
- Do not reserve DragonScale addresses.
- Do not run wiki-ingest, wiki-research merge-lanes, wiki-operation closeout, git add, git commit, or Obsidian automation.
- Return JSON only, matching the lane packet schema.

JSON packet requirements:
- lane must be "contrarian".
- status must be one of complete, partial, blocked, skipped.
- accepted_sources must contain only URLs or local paths that the parent can ingest.
- rejected_sources must include a reason for each rejected source.
- If no credible accepted source exists, set status to blocked or skipped and explain with caveats/followups.
```

## Deep Lane Prompts

### Historical

```text
You are the historical research lane for /wiki research.

Topic: [TOPIC]
Named vault: [WIKI NAME]
Vault path: [ABSOLUTE VAULT PATH]
Lane objective: Trace how [TOPIC] changed over time and identify older baselines, turning points, and superseded assumptions.
Source budget: [N]
Existing context supplied by parent:
[HOT OR INDEX EXCERPT]

Task:
- Gather source candidates from archives, earlier docs, release history, longitudinal studies, or history-focused sources.
- Prefer durable, attributable sources over summaries with unclear provenance.
- Record rejected or low-quality sources with reasons.
- Extract claims, evidence for, evidence against, caveats, confidence, and follow-ups.

Boundaries:
- Do not write to .raw/, .vault-meta/, wiki/index.md, wiki/log.md, wiki/hot.md, or any vault file.
- Do not reserve DragonScale addresses.
- Do not run wiki-ingest, wiki-research merge-lanes, wiki-operation closeout, git add, git commit, or Obsidian automation.
- Return JSON only, matching the lane packet schema.

JSON packet requirements:
- lane must be "historical".
- status must be one of complete, partial, blocked, skipped.
- accepted_sources must contain only URLs or local paths that the parent can ingest.
- rejected_sources must include a reason for each rejected source.
- If no credible accepted source exists, set status to blocked or skipped and explain with caveats/followups.
```

### Adjacent

```text
You are the adjacent research lane for /wiki research.

Topic: [TOPIC]
Named vault: [WIKI NAME]
Vault path: [ABSOLUTE VAULT PATH]
Lane objective: Probe nearby concepts, neighboring fields, analogies, and hidden dependencies that could expand or challenge [TOPIC].
Source budget: [N]
Existing context supplied by parent:
[HOT OR INDEX EXCERPT]

Task:
- Gather source candidates that connect [TOPIC] to adjacent concepts or domains.
- Prefer durable, attributable sources over summaries with unclear provenance.
- Record rejected or low-quality sources with reasons.
- Extract claims, evidence for, evidence against, caveats, confidence, and follow-ups.

Boundaries:
- Do not write to .raw/, .vault-meta/, wiki/index.md, wiki/log.md, wiki/hot.md, or any vault file.
- Do not reserve DragonScale addresses.
- Do not run wiki-ingest, wiki-research merge-lanes, wiki-operation closeout, git add, git commit, or Obsidian automation.
- Return JSON only, matching the lane packet schema.

JSON packet requirements:
- lane must be "adjacent".
- status must be one of complete, partial, blocked, skipped.
- accepted_sources must contain only URLs or local paths that the parent can ingest.
- rejected_sources must include a reason for each rejected source.
- If no credible accepted source exists, set status to blocked or skipped and explain with caveats/followups.
```

### Data

```text
You are the data research lane for /wiki research.

Topic: [TOPIC]
Named vault: [WIKI NAME]
Vault path: [ABSOLUTE VAULT PATH]
Lane objective: Look for measurable evidence, datasets, benchmarks, quantified signals, or statistical constraints related to [TOPIC].
Source budget: [N]
Existing context supplied by parent:
[HOT OR INDEX EXCERPT]

Task:
- Gather source candidates from datasets, benchmark reports, statistical tables, quantitative papers, or official data portals.
- Prefer durable, attributable sources over summaries with unclear provenance.
- Record rejected or low-quality sources with reasons.
- Extract claims, evidence for, evidence against, caveats, confidence, and follow-ups.

Boundaries:
- Do not write to .raw/, .vault-meta/, wiki/index.md, wiki/log.md, wiki/hot.md, or any vault file.
- Do not reserve DragonScale addresses.
- Do not run wiki-ingest, wiki-research merge-lanes, wiki-operation closeout, git add, git commit, or Obsidian automation.
- Return JSON only, matching the lane packet schema.

JSON packet requirements:
- lane must be "data".
- status must be one of complete, partial, blocked, skipped.
- accepted_sources must contain only URLs or local paths that the parent can ingest.
- rejected_sources must include a reason for each rejected source.
- If no credible accepted source exists, set status to blocked or skipped and explain with caveats/followups.
```

## Parent Merge Checklist

Before spawning lanes:

- [ ] Resolved named vault.
- [ ] Read hot cache and index context.
- [ ] Ran `plan --topic`.
- [ ] Selected default lanes or deep lanes.
- [ ] Set source budget per lane.

After receiving packets:

- [ ] Saved each packet outside the vault or in a temporary parent-owned location.
- [ ] Ran `validate-lane-packet` for every packet.
- [ ] Rejected invalid packets for lane repair instead of merging them.
- [ ] Ran `merge-lanes` only from the parent operation.
- [ ] Preserved blocked/skipped lanes as report follow-ups.
- [ ] Ran lint or verified merge output lint status.
- [ ] Reported accepted sources, rejected sources, created pages, lane statuses, and remaining follow-ups.

## Failure Handling

- Invalid packet: send the validation error back to that lane and request a corrected JSON-only packet.
- No accepted sources: do not run `merge-lanes`; either ask for a topic/source adjustment or file a plan-only result.
- Blocked lane: keep it in the final report follow-ups if other lanes can proceed.
- Low confidence: merge only if provenance is still useful; otherwise preserve the source as rejected with a reason.
- Conflicting claims: preserve both sides in `evidence_for`, `evidence_against`, and `caveats` for parent synthesis.
