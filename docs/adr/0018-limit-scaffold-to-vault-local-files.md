# Limit Init to Vault-local Files

We decided that first-version `/wiki init` should only create and update files inside the target named vault. It can create basic `.obsidian/` configuration, templates, wiki directories, indexes, hot cache, log, overview, canvases, and an optional CSS snippet, but it should not install community plugins, configure Local REST API, or modify global Obsidian settings.

For V2, DragonScale remains within this vault-local boundary and should be enabled by default. Creating `.vault-meta/` and related DragonScale starter state is acceptable because it stays inside the target vault.

## Consequences

- Init remains safe, reviewable, and filesystem-only.
- Users can open the generated folder in Obsidian without Codex needing to automate Obsidian itself.
- Plugin installation and live Obsidian integration remain out of scope unless a later ADR explicitly reopens them.
- V2 DragonScale init may create `.vault-meta/` by default, but it must not modify global Obsidian state.
- Do not port `claude-obsidian/bin/setup-vault.sh` as the first-version setup path. The canonical vault initializer is `scripts/wiki-init.js`.
