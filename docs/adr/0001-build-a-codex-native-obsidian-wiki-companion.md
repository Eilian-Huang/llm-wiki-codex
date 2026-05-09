# Build a Codex-native Obsidian Wiki Companion

We decided the product should be a Codex-native Obsidian wiki companion: keep the Obsidian vault experience from claude-obsidian, but use llm-wiki's stronger Codex packaging, research, provenance, audit, and compilation infrastructure. This avoids a direct port of claude-obsidian and avoids treating llm-wiki as a generic backend with Obsidian added later.

## Considered Options

- Directly port claude-obsidian to Codex.
- Extend llm-wiki with an Obsidian-flavored interface.
- Build a Codex-native companion that deliberately combines the vault UX with the research pipeline.
