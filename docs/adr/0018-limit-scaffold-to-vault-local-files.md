# Limit Init to Vault-local Files

We decided that first-version `/wiki init` should only create and update files inside the target named vault. It can create basic `.obsidian/` configuration, templates, wiki directories, indexes, hot cache, log, overview, canvases, and an optional CSS snippet, but it should not install community plugins, configure Local REST API, or modify global Obsidian settings.

## Consequences

- Init remains safe, reviewable, and filesystem-only.
- Users can open the generated folder in Obsidian without Codex needing to automate Obsidian itself.
- Plugin installation and live Obsidian integration remain optional future work.
- Do not port `claude-obsidian/bin/setup-vault.sh` as the first-version setup path. The canonical vault initializer is `scripts/wiki-init.js`.
