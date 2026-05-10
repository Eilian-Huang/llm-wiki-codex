# Enable DragonScale by Default in V2

We decided that DragonScale should become a default-on product capability in V2, not an optional extension that users must discover and enable separately.

The first-version baseline still does not create `.vault-meta/`, assign page addresses, fold logs, run semantic tiling, or use boundary-first topic selection. V2 changes that default posture: `/wiki init` should provision DragonScale state, ingest should assign stable addresses through a single-writer path, lint should validate DragonScale metadata, and research should be able to use boundary-first topic suggestions.

External-service-dependent checks remain capability-gated. Semantic tiling may require local embeddings and should report a skipped status when dependencies are unavailable, rather than failing the baseline wiki workflow.

## Consequences

- V2 planning should treat `.vault-meta/`, deterministic page addresses, log folds, DragonScale lint, and boundary-first research as default behavior.
- DragonScale setup must remain vault-local and Codex-only.
- Address allocation must be safe on Windows and should be implemented with a Node helper rather than copying Bash/flock-only behavior.
- Multi-writer ingest remains out of scope for address assignment; the parent operation owns shared DragonScale mutations.
- Semantic tiling is default in intent but dependency-aware in execution: missing local embeddings should produce an explicit skip, not a false pass or hard failure.
