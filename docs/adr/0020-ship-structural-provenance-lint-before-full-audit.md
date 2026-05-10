# Ship Structural Provenance Lint before Full Audit

We decided that the first version should include structural and provenance linting, but not a full truth-seeking audit. Lint should validate vault structure, required files, frontmatter, links, raw manifests, provenance links, index freshness, hot cache bounds, orphan pages, and research-output linkage without performing fresh external fact-checking.

## Consequences

- `/wiki lint` is the first-version quality gate.
- Full audit and fresh web fact-checking remain future work.
- Lint can still surface stale or low-confidence content as risk, but it should not claim to verify factual truth externally.
- DragonScale address validation and metadata checks are V2 default lint behavior, not first-version lint requirements.
- Semantic tiling is V2 default in intent but dependency-aware in execution; missing local embedding dependencies should be reported as skipped rather than treated as a baseline lint failure.
