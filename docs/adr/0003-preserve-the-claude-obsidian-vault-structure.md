# Preserve the claude-obsidian Vault Structure

We decided to keep the claude-obsidian vault structure as the default layout: `.raw/`, `wiki/`, `_templates/`, `_attachments/`, and root agent instructions. The llm-wiki topic hub structure is useful for multi-topic research workspaces, but it should not become the default shape of this product.

## Consequences

- Codex research outputs must be mapped into the existing vault instead of creating `hub/topics/<name>/` by default.
- Multi-topic isolation can be added later as an explicit mode, not as the first product path.
