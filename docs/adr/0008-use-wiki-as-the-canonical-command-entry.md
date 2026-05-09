# Use /wiki as the Canonical Command Entry

We decided that `/wiki` is the canonical user-facing command entry for the Codex-native Obsidian wiki companion. The reference projects will be removed from the product workspace, so the wiki namespace can belong to this project without conflicting with llm-wiki or claude-obsidian.

## Consequences

- Documentation and examples should use `/wiki`, `/wiki init`, `/wiki research`, `/wiki query`, `/wiki ingest`, and `/wiki lint`.
- If a Codex runtime cannot register custom slash commands directly, the implementation should still route `/wiki`-style user text through the wiki skill/router.
- Avoid introducing `@obsidian-wiki` as the product-facing name unless a later Codex packaging constraint makes it necessary.
