# Keep First-version Node Scripts Zero Dependency

We decided that first-version Node utility scripts should use only the Node.js standard library. The first version should not add npm dependencies for frontmatter parsing, YAML parsing, Markdown ASTs, link scanning, or canvas manipulation.

## Consequences

- Plugin installation and sandbox execution stay simple.
- Parsers should support the controlled schemas this product writes instead of trying to parse every Markdown/YAML edge case.
- New dependencies require a later explicit decision when the value outweighs install and maintenance cost.
