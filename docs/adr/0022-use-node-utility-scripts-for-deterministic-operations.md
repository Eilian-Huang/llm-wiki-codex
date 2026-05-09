# Use Node Utility Scripts for Deterministic Operations

We decided to write deterministic helper scripts in Node.js. These scripts should handle registry resolution, init, lint, index maintenance, canvas maintenance, and structured file operations while the research orchestration remains primarily in the Codex skill workflow.

## Consequences

- The first version stays cross-platform across Windows, macOS, and Linux.
- JSON, frontmatter, Markdown links, and `.canvas` files can be handled with more predictable tooling.
- PowerShell may be used by a local operator, but it should not be the primary implementation language for product scripts.
