# Store Named Vaults in a Codex-readable Registry

We decided to store named vault aliases in `~/.config/llm-wiki-codex/vaults.json`. This keeps `--wiki nutrition` stable across projects without inheriting llm-wiki's hub/topics layout or trying to infer paths from Obsidian internals.

## Considered Options

- Reuse llm-wiki's hub config.
- Infer vaults from Obsidian app configuration.
- Store an explicit Codex-readable vault registry.

## Consequences

- Codex can resolve `--wiki <name>` before any wiki operation.
- The registry should include a `default` alias and a `vaults` object mapping aliases to absolute paths.
- Each registered path must point to a complete claude-obsidian-style vault.
