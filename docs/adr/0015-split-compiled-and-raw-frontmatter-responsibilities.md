# Split Compiled and Raw Frontmatter Responsibilities

We decided to keep compiled wiki page frontmatter concise while storing detailed provenance metadata on `.raw/` source files. Compiled pages should expose the metadata readers and wiki workflows need, while raw files carry retrieval, credibility, research session, retriever, and extracted-claim details.

## Consequences

- `wiki/` pages should not be overloaded with every research-session field.
- `.raw/` files are the authoritative place for detailed source provenance.
- Compiled pages should still include enough provenance links to support audit workflows.
