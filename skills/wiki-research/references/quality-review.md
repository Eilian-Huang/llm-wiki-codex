# Research Quality Review

Use this reference after a `/wiki research` report is produced and before claiming the result is ready for durable use.

The deterministic helper checks source-support and report-shape signals:

```powershell
node scripts/wiki-quality.js evaluate-report --report <report.md> --json
```

The helper emits a `pass`, `review`, or `fail` band with counts for claims, source-supported claims, substantive evidence sections, rejected-source notes, durable follow-ups, confidence labels, and source diversity across compiled source pages plus raw provenance links.

This does not verify external truth. It only checks whether the report preserves enough visible support for a Codex reviewer to inspect.

## Reviewer Judgment

Use deterministic findings as the first pass, then apply reviewer judgment:

- Confirm the claim table actually matches the report summary.
- Compare evidence for and evidence against rather than rewarding one-sided coverage.
- Check caveats for scope limits, missing populations, stale dates, or source-type limitations.
- Inspect rejected-source notes for useful reasons, not just placeholders.
- Turn durable follow-ups into future `/goal` objectives or `/wiki research --plan` candidates only when they are specific and source-seeking.
- Do not convert the backlog into `/wiki inventory` or `/wiki tasks`; use `node scripts/wiki-followups.js --vault <absolute-path> --json` for read-only aggregation and add `--write` only for the explicit `wiki/meta/followups.md` summary.

## Bands

- `pass`: report has sourced claims, evidence in both directions, caveats, confidence, rejected-source notes, durable follow-ups, and provenance.
- `review`: report is structurally usable but needs human attention before being treated as high confidence.
- `fail`: report is missing report frontmatter, claims, meaningful source support, or raw provenance.

Do not describe any band as fact-checking. A `pass` result means the report is inspectable and source-supported, not externally proven true.
