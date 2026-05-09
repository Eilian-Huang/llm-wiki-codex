# Support Canvas as File Canvas First

We decided to keep Obsidian canvas support, but the first version only writes and maintains `.canvas` files through the filesystem. It should not require Obsidian's Local REST API, MCP, or GUI automation.

## Consequences

- Codex can create and update canvases such as `wiki/canvases/main.canvas` or `wiki/canvases/research.canvas`.
- Canvas workflows can place reports, concepts, entities, and research outputs as nodes.
- Live Obsidian integration remains optional future work.
