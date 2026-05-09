# Map Named Wiki Targets to Named Vaults

We decided that a research target such as `--wiki nutrition` selects a named Obsidian vault, not a topic folder, domain folder, or llm-wiki hub entry. Each named vault keeps the claude-obsidian vault structure, including `.raw/`, `wiki/`, hot cache, templates, and attachments.

## Considered Options

- Treat `--wiki nutrition` as a domain inside the current vault.
- Preserve llm-wiki hub registry semantics and map `--wiki nutrition` to `HUB/topics/nutrition/`.
- Treat `--wiki nutrition` as a named Obsidian vault alias.

## Consequences

- The product needs a vault registry or config that maps aliases like `nutrition` to absolute vault paths.
- Research code must resolve the target vault before writing outputs.
- Domain organization remains a responsibility inside each vault, not the meaning of `--wiki`.
