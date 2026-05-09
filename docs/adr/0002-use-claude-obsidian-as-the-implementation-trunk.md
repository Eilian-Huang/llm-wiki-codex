# Use claude-obsidian as the Implementation Trunk

We decided to use `claude-obsidian` as the implementation trunk because its Obsidian vault structure is the preferred product shape. `llm-wiki` will be treated as a research capability donor: its Codex packaging, provenance, audit, inventory, dataset, and multi-round research ideas can be selectively adapted, but they should not replace the claude-obsidian directory model by default.

## Considered Options

- Use `llm-wiki` as the implementation trunk and add Obsidian UX later.
- Use `claude-obsidian` as the implementation trunk and port selected llm-wiki research capabilities.

## Consequences

- Codex work should preserve the claude-obsidian vault model unless a later decision explicitly changes it.
- Research functionality should be adapted into the claude-obsidian shape instead of forcing users into llm-wiki's topic hub layout.
