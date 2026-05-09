# Use .raw as the Provenance Source Layer

We decided that research writes immutable retrieved sources into each named vault's `.raw/` layer, not into llm-wiki's `raw/` directory. The files should adopt stronger llm-wiki-style provenance frontmatter so Codex can trace source URL, type, ingestion time, credibility, research session, retriever, and extracted claims.

## Consequences

- The Obsidian-facing vault stays compatible with claude-obsidian's hidden source-layer convention.
- Research workflows can still support credibility scoring and replayable provenance.
- Compiled wiki pages must link back to `.raw/` source files instead of treating source summaries as evidence.
