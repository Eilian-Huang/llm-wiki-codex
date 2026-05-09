# Limit the First-version Command Set

We decided that the first version should ship a bounded command surface: `/wiki`, `/wiki init`, `/wiki research`, `/wiki query`, `/wiki ingest`, `/wiki lint`, and `/wiki canvas`. Commands for inventory, dataset, audit, output, assess, ingest-collection, and thesis are out of first-version scope.

## Consequences

- Product behavior stays focused on the core vault loop.
- Documentation and tests should not imply support for deferred commands.
- Thesis can remain a future research mode, but it should not ship as a first-version command.
- Do not add a product-root `commands/` folder for Claude-style command wrappers in the first version. The Codex skill router is authoritative.
- Legacy reference commands map into the canonical surface: `/save` behavior is handled by the `/wiki query` save-offer flow, `/canvas` maps to `/wiki canvas`, and `/autoresearch` maps to `/wiki research`.
